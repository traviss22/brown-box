#!/usr/bin/env python3
"""
Brown Box network helper (Raspberry Pi OS Bookworm or later).

Serves brownbox.html at http://127.0.0.1:8765/ and gives its Wi-Fi, Bluetooth, battery and GPS
screens something real to talk to (battery and GPS live in brownbox_live.py, next to this file):
  Wi-Fi      -> nmcli        (NetworkManager, the default on current Raspberry Pi OS)
  Bluetooth  -> bluetoothctl (BlueZ)

It only listens on 127.0.0.1, so nothing else on the network can reach it.

  sudo python3 brownbox-net.py            # run it by hand
  sudo systemctl enable --now brownbox-net # or as the service (see brownbox-net.service)

Settings (environment): BROWNBOX_WEB = folder holding brownbox.html (default: the folder above this one)
                        BROWNBOX_PORT = port (default 8765)
"""
import json, os, re, subprocess, sys, threading, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import brownbox_live  # battery gauge + USB GPS
import brownbox_web   # the LCD web browser
import brownbox_farmdash  # Tools > FarmDash
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.abspath(os.environ.get("BROWNBOX_WEB", os.path.join(HERE, "..")))
PORT = int(os.environ.get("BROWNBOX_PORT", "8765"))
HOSTS = {"127.0.0.1:%d" % PORT, "localhost:%d" % PORT}
READ_ONLY = {"/api/status", "/api/wifi/scan", "/api/wifi/saved", "/api/bt/list", "/api/live", "/api/farmdash", "/api/geocode"}
ACTION_LOCK = threading.Lock()
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png"}


def run(args, timeout=30):
    """Run a command (never through a shell). Returns (code, stdout, stderr)."""
    try:
        p = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
        return p.returncode, p.stdout or "", p.stderr or ""
    except FileNotFoundError:
        return 127, "", args[0] + " is not installed"
    except subprocess.TimeoutExpired:
        return 124, "", "timed out"


# ---------------------------------------------------------------- Wi-Fi (nmcli)
def split_terse(line):
    """nmcli -t separates fields with ':' and escapes ':' and '\\' inside values with a backslash."""
    out, cur, esc = [], "", False
    for ch in line:
        if esc:
            cur += ch; esc = False
        elif ch == "\\":
            esc = True
        elif ch == ":":
            out.append(cur); cur = ""
        else:
            cur += ch
    out.append(cur)
    return out


def wifi_dev():
    _, o, _ = run(["nmcli", "-t", "-f", "DEVICE,TYPE,STATE,CONNECTION", "device"])
    for line in o.splitlines():
        f = split_terse(line)
        if len(f) >= 4 and f[1] == "wifi":
            return {"dev": f[0], "state": f[2], "con": f[3]}
    return None


def wifi_saved():
    """Saved Wi-Fi profiles as {name, ssid}. The profile name isn't always the network name
    (Raspberry Pi Imager calls its one "preconfigured"), so look the SSID up for each."""
    _, o, _ = run(["nmcli", "-t", "-f", "NAME,TYPE", "connection", "show"])
    out = []
    for f in map(split_terse, o.splitlines()):
        if len(f) >= 2 and f[1] in ("802-11-wireless", "wifi"):
            _, so, _ = run(["nmcli", "-g", "802-11-wireless.ssid", "connection", "show", "id", f[0]])
            out.append({"name": f[0], "ssid": so.strip() or f[0]})
    return out


def saved_name(ssid):
    for p in wifi_saved():
        if p["ssid"] == ssid:
            return p["name"]
    return None


def wifi_status():
    _, o, _ = run(["nmcli", "radio", "wifi"])
    radio = o.strip() == "enabled"
    d = wifi_dev() or {}
    ssid, signal, ip = "", 0, ""
    if d.get("state", "").startswith("connected"):
        _, o, _ = run(["nmcli", "-t", "-f", "IN-USE,SSID,SIGNAL", "device", "wifi", "list", "--rescan", "no"])
        for line in o.splitlines():
            f = split_terse(line)
            if len(f) >= 3 and f[0] == "*":
                ssid, signal = f[1], int(f[2] or 0)
        ssid = ssid or d.get("con", "")
        _, o, _ = run(["nmcli", "-g", "IP4.ADDRESS", "device", "show", d["dev"]])
        ip = o.strip().split("|")[0].split("/")[0].strip()
    return {"radio": radio, "dev": d.get("dev", ""), "state": d.get("state", "unavailable"), "ssid": ssid, "signal": signal, "ip": ip}


def wifi_scan():
    rc, o, e = run(["nmcli", "-t", "-f", "IN-USE,SSID,SIGNAL,SECURITY", "device", "wifi", "list", "--rescan", "yes"], timeout=40)
    if rc:
        return {"ok": False, "msg": (e.strip().splitlines() or ["Scan failed"])[-1][:60]}
    saved, best = {p["ssid"] for p in wifi_saved()}, {}
    for line in o.splitlines():
        f = split_terse(line)
        if len(f) < 4 or not f[1]:
            continue  # hidden networks have no name
        sec = f[3].strip()
        n = {"ssid": f[1], "signal": int(f[2] or 0), "security": "" if sec in ("", "--") else sec, "inuse": f[0] == "*", "saved": f[1] in saved}
        old = best.get(n["ssid"])
        if not old or n["inuse"] or (n["signal"] > old["signal"] and not old["inuse"]):
            best[n["ssid"]] = n
    nets = sorted(best.values(), key=lambda n: (not n["inuse"], -n["signal"]))
    return {"ok": True, "nets": nets[:40]}


def wifi_connect(ssid, pw, hidden):
    if not ssid:
        return {"ok": False, "msg": "No network name"}
    prof = saved_name(ssid)
    if not pw and prof:
        rc, o, e = run(["nmcli", "connection", "up", "id", prof], timeout=60)
    else:
        args = ["nmcli", "device", "wifi", "connect", ssid]
        if pw:
            args += ["password", pw]
        if hidden:
            args += ["hidden", "yes"]
        rc, o, e = run(args, timeout=60)
    if rc == 0:
        return {"ok": True, "msg": "Connected to " + ssid}
    text = (e + "\n" + o).strip()
    if re.search(r"secrets were required|802-1x|psk|password", text, re.I):
        # a failed first try leaves a half-made profile behind; drop it so the next try starts clean
        if pw and not prof:
            left = saved_name(ssid)
            if left:
                run(["nmcli", "connection", "delete", "id", left])
        return {"ok": False, "msg": "Wrong password"}
    if re.search(r"no network with ssid", text, re.I):
        return {"ok": False, "msg": "Network not found"}
    return {"ok": False, "msg": (text.splitlines() or ["Could not connect"])[-1].replace("Error: ", "")[:60]}


def wifi_disconnect():
    d = wifi_dev()
    if not d or not d["state"].startswith("connected"):
        return {"ok": False, "msg": "Not connected"}
    rc, _, e = run(["nmcli", "device", "disconnect", d["dev"]])
    return {"ok": rc == 0, "msg": "Disconnected" if rc == 0 else e.strip()[:60]}


def wifi_forget(name):
    rc, _, e = run(["nmcli", "connection", "delete", "id", name])
    return {"ok": rc == 0, "msg": "Forgot it" if rc == 0 else "Not a saved network"}


def wifi_radio(on):
    rc, _, e = run(["nmcli", "radio", "wifi", "on" if on else "off"])
    return {"ok": rc == 0, "msg": ("Wi-Fi on" if on else "Wi-Fi off") if rc == 0 else e.strip()[:60]}


# ---------------------------------------------------------------- Bluetooth (bluetoothctl)
MAC = re.compile(r"^[0-9A-F]{2}(:[0-9A-F]{2}){5}$")


def btctl(*args, timeout=15):
    return run(["bluetoothctl", *args], timeout=timeout)


def bt_power():
    _, o, _ = btctl("show")
    return "Powered: yes" in o


def bt_info(mac):
    _, o, _ = btctl("info", mac)
    d = {"mac": mac, "name": "", "icon": "", "paired": False, "connected": False, "trusted": False}
    for line in o.splitlines():
        line = line.strip()
        k, _, v = line.partition(":")
        v = v.strip()
        if k == "Name":
            d["name"] = v
        elif k == "Alias" and not d["name"] and v.replace("-", ":") != mac:
            d["name"] = v
        elif k == "Icon":
            d["icon"] = v
        elif k in ("Paired", "Connected", "Trusted"):
            d[k.lower()] = v == "yes"
    return d


def bt_devices():
    _, o, _ = btctl("devices")
    macs = []
    for line in o.splitlines():
        m = re.match(r"Device ([0-9A-F:]{17})", line.strip())
        if m and m.group(1) not in macs:
            macs.append(m.group(1))
    devs = [bt_info(m) for m in macs[:30]]
    devs.sort(key=lambda d: (not d["connected"], not d["paired"], d["name"] == "", d["name"].lower()))
    return devs


def bt_connected_names():
    rc, o, _ = btctl("devices", "Connected")  # BlueZ 5.65+; one call instead of one per device
    if rc == 0:
        return [m.group(2) or m.group(1) for m in (re.match(r"Device ([0-9A-F:]{17}) ?(.*)", l.strip()) for l in o.splitlines()) if m]
    return [d["name"] or d["mac"] for d in bt_devices() if d["connected"]]


def bt_wait(mac, key, secs):
    end = time.time() + secs
    while time.time() < end:
        if bt_info(mac)[key]:
            return True
        time.sleep(1)
    return False


def bt_result(ok, msg):
    return {"ok": ok, "msg": msg, "devs": bt_devices()}


def bt_scan(secs):
    btctl("power", "on")
    secs = max(4, min(20, int(secs or 10)))
    btctl("--timeout", str(secs), "scan", "on", timeout=secs + 10)
    return {"ok": True, "devs": bt_devices()}


def bt_known(mac):
    rc, _, _ = btctl("info", mac)
    return rc == 0


def bt_connect(mac):
    if not bt_known(mac):  # BlueZ forgets unpaired devices about 30 s after a scan; look again
        btctl("--timeout", "8", "scan", "on", timeout=18)
        if not bt_known(mac):
            return bt_result(False, "Not found. In pairing mode?")
    d = bt_info(mac)
    if not d["paired"]:
        btctl("--timeout", "20", "pair", mac, timeout=30)
        if not bt_wait(mac, "paired", 10):
            return bt_result(False, "Pairing failed")
    if not d["trusted"]:
        btctl("trust", mac)
    btctl("--timeout", "15", "connect", mac, timeout=25)
    if bt_wait(mac, "connected", 10):
        return bt_result(True, "Connected " + (d["name"] or mac))
    return bt_result(False, "Paired, but not connected")


def bt_disconnect(mac):
    btctl("disconnect", mac)
    return bt_result(not bt_info(mac)["connected"], "Disconnected")


def bt_remove(mac):
    rc, _, _ = btctl("remove", mac)
    return bt_result(rc == 0, "Forgot device" if rc == 0 else "Could not remove")


def bt_set_power(on):
    rc, _, _ = btctl("power", "on" if on else "off")
    return {"ok": rc == 0, "msg": ("Bluetooth on" if on else "Bluetooth off") if rc == 0 else "Bluetooth not ready", "devs": bt_devices() if on else []}


def status():
    try:
        bt = {"power": bt_power(), "connected": bt_connected_names()}
    except Exception:
        bt = {"power": False, "connected": []}
    return {"brownbox": 1, "wifi": wifi_status(), "bt": bt}


# ---------------------------------------------------------------- web server
class Handler(BaseHTTPRequestHandler):
    server_version = "BrownBox/1.0"

    def log_message(self, *a):
        pass

    def reply(self, code, body, ctype="application/json"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def host_ok(self):
        if self.headers.get("Host") not in HOSTS:  # blocks DNS-rebinding tricks
            self.reply(403, {"ok": False, "msg": "bad host"})
            return False
        return True

    def do_GET(self):
        if not self.host_ok():
            return
        path = urlparse(self.path).path
        if path.startswith("/api/"):
            if path not in READ_ONLY:
                return self.reply(405, {"ok": False, "msg": "use POST"})
            return self.api(path, {k: v[0] for k, v in parse_qs(urlparse(self.path).query).items()})
        if path == "/favicon.ico":
            return self.reply(204, b"", "image/x-icon")
        if path in ("/", "/index.html"):
            path = "/brownbox.html"
        fn = os.path.abspath(os.path.join(WEB, path.lstrip("/")))
        ext = os.path.splitext(fn)[1]
        if not fn.startswith(WEB + os.sep) or ext not in TYPES or not os.path.isfile(fn):
            return self.reply(404, b"not found", "text/plain")
        with open(fn, "rb") as f:
            self.reply(200, f.read(), TYPES[ext])

    def do_POST(self):
        if not self.host_ok():
            return
        # only the page this helper serves can do this: a JSON body plus our own header means a
        # browser would need a CORS preflight from any other site, and this server never allows one
        if not self.headers.get("Content-Type", "").startswith("application/json") or self.headers.get("X-BrownBox") != "1":
            return self.reply(415, {"ok": False, "msg": "JSON only"})
        n = int(self.headers.get("Content-Length") or 0)
        if n > 4096:
            return self.reply(413, {"ok": False, "msg": "too big"})
        try:
            body = json.loads(self.rfile.read(n) or b"{}")
            if not isinstance(body, dict):
                raise ValueError
        except ValueError:
            return self.reply(400, {"ok": False, "msg": "bad JSON"})
        self.api(urlparse(self.path).path, body)

    def web(self, path, b):
        url = str(b.get("url", ""))[:2048]
        try:
            if path == "/api/web/page":
                form = b.get("form") if isinstance(b.get("form"), dict) else None
                if form:
                    form = {"action": str(form.get("action", ""))[:2048],
                            "fields": {str(k)[:100]: str(v)[:300] for k, v in list((form.get("fields") or {}).items())[:30]}}
                result = brownbox_web.fetch_page(url, form)
            else:
                result = brownbox_web.fetch_image(url, b.get("w", 200), b.get("h", 240))
        except Exception as e:  # never let a strange page take the helper down
            result = {"ok": False, "msg": str(e)[:60]}
        self.reply(200, result)

    def api(self, path, b):
        if path in ("/api/web/page", "/api/web/img"):  # no radio lock: pages load while Wi-Fi stuff runs
            return self.web(path, b)
        s = lambda k: str(b.get(k, ""))[:64]
        mac = s("mac").upper()
        needs_mac = path in ("/api/bt/connect", "/api/bt/disconnect", "/api/bt/remove")
        if needs_mac and not MAC.match(mac):
            return self.reply(400, {"ok": False, "msg": "bad device address"})
        routes = {
            "/api/status": lambda: status(),
            "/api/live": lambda: brownbox_live.snapshot(),
            "/api/farmdash": lambda: brownbox_farmdash.snapshot(b),
            "/api/geocode": lambda: brownbox_farmdash.geocode(b.get("q")),
            "/api/wifi/scan": lambda: wifi_scan(),
            "/api/wifi/saved": lambda: {"ok": True, "saved": wifi_saved()},
            "/api/wifi/connect": lambda: wifi_connect(s("ssid"), s("password"), bool(b.get("hidden"))),
            "/api/wifi/disconnect": lambda: wifi_disconnect(),
            "/api/wifi/forget": lambda: wifi_forget(s("name")),
            "/api/wifi/radio": lambda: wifi_radio(bool(b.get("on"))),
            "/api/bt/list": lambda: {"ok": True, "devs": bt_devices()},
            "/api/bt/scan": lambda: bt_scan(b.get("secs", 10)),
            "/api/bt/connect": lambda: bt_connect(mac),
            "/api/bt/disconnect": lambda: bt_disconnect(mac),
            "/api/bt/remove": lambda: bt_remove(mac),
            "/api/bt/power": lambda: bt_set_power(bool(b.get("on"))),
        }
        fn = routes.get(path)
        if not fn:
            return self.reply(404, {"ok": False, "msg": "unknown"})
        try:
            if path in READ_ONLY and path != "/api/wifi/scan" and path != "/api/bt/list":
                result = fn()
            else:
                with ACTION_LOCK:  # one radio action at a time
                    result = fn()
            self.reply(200, result)
        except Exception as e:  # keep the box running whatever happens
            self.reply(200, {"ok": False, "msg": str(e)[:60]})


if __name__ == "__main__":
    print("Brown Box helper on http://127.0.0.1:%d/  (serving %s)" % (PORT, WEB), flush=True)
    brownbox_live.start()
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
