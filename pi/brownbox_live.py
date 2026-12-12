"""
Live data for the Brown Box helper: the UPS battery gauge and a USB GPS receiver.

Battery: the Waveshare UPS Module 3S has an INA219 chip on I2C (address 0x41) that measures the
three 18650 cells. We read the pack voltage and the current through its 0.01 ohm shunt resistor.
When the pack runs low and isn't charging, the Pi shuts itself down cleanly.

GPS: any USB receiver that speaks NMEA. u-blox 7 / 8 dongles (the UBX-7020 "BU-353S4 style" ones)
show up as /dev/ttyACM0 and need no driver: Linux has it built in. Older Prolific ones show up
as /dev/ttyUSB0 at 4800 baud; that's handled too.

Settings (environment):
  BROWNBOX_UPS_ADDR       I2C address of the gauge (default 0x41)
  BROWNBOX_UPS_SHUNT      shunt resistor in ohms (default 0.01)
  BROWNBOX_CHARGE_SIGN    1 if positive current means charging (default), -1 if the other way
  BROWNBOX_LOW_SHUTDOWN   1 to shut down on a flat battery (default), 0 to never
  BROWNBOX_SHUTDOWN_V     pack voltage that counts as flat (default 9.75 = 3.25 V per cell)
  BROWNBOX_GPS            force a GPS device path (default: find it)
"""
import glob, os, select, subprocess, termios, threading, time

LOCK = threading.Lock()
POWER = {"ok": False, "v": 0.0, "pct": 0, "amps": 0.0, "charging": False, "low": False, "shutdown_in": 0}
GPS = {"device": "", "q": 0, "fix": False, "lat": 0.0, "lon": 0.0, "alt_ft": 0.0, "speed_mph": 0.0,
       "course": 0.0, "sats": 0, "hdop": 0.0, "time": "", "age": 999.0}
_last_fix = 0.0

# ---------------------------------------------------------------- battery (INA219)
CELL_CURVE = [(3.30, 0), (3.50, 8), (3.60, 18), (3.70, 38), (3.80, 55), (3.90, 70), (4.00, 82), (4.10, 92), (4.20, 100)]


def cell_pct(v):
    if v <= CELL_CURVE[0][0]:
        return 0
    for (v0, p0), (v1, p1) in zip(CELL_CURVE, CELL_CURVE[1:]):
        if v <= v1:
            return round(p0 + (p1 - p0) * (v - v0) / (v1 - v0))
    return 100


def _open_bus():
    for mod in ("smbus2", "smbus"):
        try:
            m = __import__(mod)
            return m.SMBus(1)
        except Exception:
            continue
    return None


def _word(bus, addr, reg):
    raw = bus.read_word_data(addr, reg)
    return ((raw & 0xFF) << 8) | (raw >> 8)  # INA219 sends high byte first


def power_loop():
    addr = int(os.environ.get("BROWNBOX_UPS_ADDR", "0x41"), 0)
    shunt = float(os.environ.get("BROWNBOX_UPS_SHUNT", "0.01"))
    sign = 1 if os.environ.get("BROWNBOX_CHARGE_SIGN", "1") != "-1" else -1
    auto_off = os.environ.get("BROWNBOX_LOW_SHUTDOWN", "1") != "0"
    flat_v = float(os.environ.get("BROWNBOX_SHUTDOWN_V", "9.75"))
    bus, low_since, fails = None, 0.0, 0
    while True:
        time.sleep(2)
        try:
            if bus is None:
                bus = _open_bus()
                if bus is None:
                    time.sleep(28)  # no I2C library or bus: look again later
                    continue
            v = (_word(bus, addr, 0x02) >> 3) * 0.004          # bus voltage register, 4 mV steps
            sh = _word(bus, addr, 0x01)
            sh = sh - 0x10000 if sh & 0x8000 else sh             # signed, 10 uV steps
            amps = sign * sh * 10e-6 / shunt
            fails = 0
        except Exception:
            fails += 1
            if fails > 3:
                with LOCK:
                    POWER.update(ok=False)
                bus = None
                time.sleep(10)
            continue
        if v < 5:  # nothing sensible: not a UPS 3S on this address
            with LOCK:
                POWER.update(ok=False)
            continue
        charging = amps > 0.05
        pct = cell_pct(v / 3)
        now = time.time()
        # flat no matter which way the current reads: a pack on charge climbs past this within seconds
        if auto_off and v < flat_v:
            low_since = low_since or now
        else:
            low_since = 0.0
        # flat for 60 s straight: give 30 s warning on screen, then shut down cleanly
        left = 0
        if low_since:
            left = max(0, int(90 - (now - low_since)))
            if now - low_since >= 90:
                subprocess.run(["systemctl", "poweroff"])
        with LOCK:
            POWER.update(ok=True, v=round(v, 2), pct=pct, amps=round(amps, 2), charging=charging,
                         low=pct <= 15, shutdown_in=left if left and left <= 30 else 0)


# ---------------------------------------------------------------- GPS (NMEA over USB serial)
BAUD = {4800: termios.B4800, 9600: termios.B9600, 38400: termios.B38400}


def _checksum_ok(line):
    if "*" not in line:
        return False
    body, _, cs = line[1:].partition("*")
    calc = 0
    for ch in body:
        calc ^= ord(ch)
    try:
        return calc == int(cs[:2], 16)
    except ValueError:
        return False


def _deg(val, hemi):
    if not val:
        return None
    d = float(val)
    deg = int(d // 100)
    out = deg + (d - deg * 100) / 60
    return -out if hemi in ("S", "W") else out


def parse_nmea(line):
    """Update GPS from one sentence. Returns True if it was a sentence we use."""
    line = line.strip()
    if not line.startswith("$") or not _checksum_ok(line):
        return False
    f = line.split("*")[0].split(",")
    kind = f[0][3:]
    try:
        return _apply(kind, f)
    except (ValueError, IndexError):
        return False


def _apply(kind, f):
    global _last_fix
    with LOCK:
        if kind == "GGA" and len(f) >= 10:
            q = int(f[6] or 0)
            GPS.update(q=q, sats=int(f[7] or 0), hdop=float(f[8] or 0))
            if q > 0:
                lat, lon = _deg(f[2], f[3]), _deg(f[4], f[5])
                if lat is not None and lon is not None:
                    GPS.update(lat=lat, lon=lon, alt_ft=round(float(f[9] or 0) * 3.28084))
                    _last_fix = time.time()
            GPS["fix"] = q > 0
            return True
        if kind == "RMC" and len(f) >= 9:
            if f[2] == "A":
                GPS["speed_mph"] = round(float(f[7] or 0) * 1.15078, 1)
                if f[8]:
                    GPS["course"] = float(f[8])
            if f[1]:
                GPS["time"] = f[1][:2] + ":" + f[1][2:4] + ":" + f[1][4:6]
            return True
        if kind == "GLL" and len(f) >= 7 and f[6] == "A":
            lat, lon = _deg(f[1], f[2]), _deg(f[3], f[4])
            if lat is not None and lon is not None:
                GPS.update(lat=lat, lon=lon, fix=True, q=GPS["q"] or 1)
                _last_fix = time.time()
            return True
        if kind == "VTG" and len(f) >= 8 and f[7]:
            GPS["speed_mph"] = round(float(f[7]) * 0.621371, 1)
            if f[1]:
                GPS["course"] = float(f[1])
            return True
    return False


def find_gps():
    forced = os.environ.get("BROWNBOX_GPS")
    if forced:
        return forced if os.path.exists(forced) else ""
    for pat in ("/dev/gps0", "/dev/serial/by-id/*u-blox*", "/dev/serial/by-id/*GPS*", "/dev/serial/by-id/*gps*", "/dev/ttyACM*", "/dev/ttyUSB*"):
        hits = sorted(glob.glob(pat))
        if hits:
            return os.path.realpath(hits[0])
    return ""


def _open_serial(dev, baud):
    fd = os.open(dev, os.O_RDONLY | os.O_NOCTTY | os.O_NONBLOCK)
    a = termios.tcgetattr(fd)
    a[0] = 0                                   # iflag: raw
    a[1] = 0                                   # oflag
    a[2] = termios.CS8 | termios.CREAD | termios.CLOCAL
    a[3] = 0                                   # lflag: no echo, no line editing
    a[4] = a[5] = BAUD[baud]
    termios.tcsetattr(fd, termios.TCSANOW, a)
    return fd


def _read_for(fd, secs):
    """Read and parse for up to secs. Returns how many good sentences arrived."""
    buf, good, end = b"", 0, time.time() + secs
    while time.time() < end:
        r, _, _ = select.select([fd], [], [], 1.0)
        if not r:
            continue
        chunk = os.read(fd, 4096)
        if not chunk:
            raise OSError("unplugged")
        buf += chunk
        while b"\n" in buf:
            line, buf = buf.split(b"\n", 1)
            if parse_nmea(line.decode("ascii", "ignore")):
                good += 1
        buf = buf[-512:]
    return good


def gps_loop():
    while True:
        dev = find_gps()
        if not dev:
            with LOCK:
                GPS.update(device="", fix=False, q=0)
            time.sleep(3)
            continue
        bauds = [9600, 4800, 38400] if "ttyACM" not in dev else [9600]
        fd = None
        try:
            for b in bauds:  # find the speed it talks at (USB-ACM ones ignore this)
                fd = _open_serial(dev, b)
                if _read_for(fd, 3):
                    break
                os.close(fd)
                fd = None
            if fd is None:
                time.sleep(3)
                continue
            with LOCK:
                GPS["device"] = dev
            quiet = 0
            while True:
                quiet = 0 if _read_for(fd, 5) else quiet + 1
                if quiet >= 2:  # 10 s with nothing: start over
                    break
        except (OSError, termios.error):
            pass
        finally:
            if fd is not None:
                try:
                    os.close(fd)
                except OSError:
                    pass
        with LOCK:
            GPS.update(device="", fix=False, q=0)
        time.sleep(2)


def snapshot():
    with LOCK:
        g = dict(GPS)
        g["age"] = round(time.time() - _last_fix, 1) if _last_fix else 999.0
        if g["age"] > 5:
            g["fix"] = False
        return {"ok": True, "power": dict(POWER), "gps": g}


def start():
    for fn in (power_loop, gps_loop):
        threading.Thread(target=fn, daemon=True).start()
