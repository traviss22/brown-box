"""
Web browsing for the Brown Box "Prairie Navigator" (Tools > Web Browser).

The LCD page can't load other websites itself, so it asks this helper. We fetch the page, throw
away scripts, styles and layout, and send back what a 1996 browser on a 240x320 screen could show:
headings, paragraphs, list items, links, simple search boxes, and pictures turned into 1-bit
dithered bitmaps. No JavaScript ever runs, so modern app-style sites will look empty; plain
sites (news text editions, Wikipedia, FrogFind, the weather service) work well.
"""
import base64, html, io, re, socket, ssl, unicodedata, urllib.error, urllib.request
from html.parser import HTMLParser
from urllib.parse import urlencode, urljoin, urlparse, urlunparse

UA = "Mozilla/5.0 (X11; Linux armv7l) BrownBox/1.0 (like Mosaic; text mode)"
MAX_PAGE = 2_500_000      # bytes of HTML we're willing to download
MAX_IMG = 3_000_000
MAX_ITEMS = 1800
TIMEOUT = 15

SKIP = {"script", "style", "noscript", "template", "svg", "iframe", "object", "embed", "canvas", "select", "textarea", "button", "map", "datalist", "math"}
BLOCK = {"p", "div", "section", "article", "header", "footer", "main", "aside", "nav", "ul", "ol", "dl", "dd", "dt", "table",
         "tr", "blockquote", "figure", "figcaption", "form", "fieldset", "center", "address", "details", "summary", "body", "html"}
HEAD = {"h1", "h2", "h3", "h4", "h5", "h6"}
VOID = {"br", "hr", "img", "input", "meta", "link", "area", "base", "col", "source", "track", "wbr", "param", "embed"}

# characters our little LCD fonts don't have
TRANS = {"‘": "'", "’": "'", "‚": ",", "“": '"', "”": '"', "„": '"', "–": "-", "—": "--",
         "―": "-", "…": "...", " ": " ", "•": "*", "·": "*", "«": "<<", "»": ">>", "‹": "<",
         "›": ">", "°": " deg", "©": "(c)", "®": "(R)", "™": "(TM)", "×": "x", "½": "1/2",
         "¼": "1/4", "¾": "3/4", "←": "<-", "→": "->", "↑": "^", "↓": "v", "£": "L", "€": "EUR",
         "÷": "/", "≤": "<=", "≥": ">=", "′": "'", "″": '"', "​": "", "‎": "", "‏": "", "﻿": ""}


def ascii_text(s):
    s = "".join(TRANS.get(c, c) for c in s)
    s = unicodedata.normalize("NFKD", s)
    return "".join(c for c in s if 32 <= ord(c) < 127 or c == "\n")


class Simplifier(HTMLParser):
    def __init__(self, base):
        super().__init__(convert_charrefs=True)
        self.base = base
        self.title = ""
        self.items = []          # {"k": kind, "r": [[text, link], ...]} or images / inputs
        self.links = []          # absolute URLs
        self.forms = []          # {"action", "method", "hidden": {}}
        self.runs, self.kind = [], "p"
        self.skip_tag, self.skip_n = None, 0   # inside something we don't show (a script, a hidden block)
        self.in_title = False
        self.pre = 0
        self.link = -1
        self.form = -1
        self.list_depth = 0
        self.link_has_text = False
        self.refresh = ""

    # ---- output helpers
    def flush(self):
        runs = [r for r in self.runs if r[0]]
        if runs:
            if not self.pre:
                # collapse whitespace across runs
                out, prev_space = [], True
                for text, ln in runs:
                    t = re.sub(r"\s+", " ", text)
                    if prev_space:
                        t = t.lstrip()
                    if t:
                        prev_space = t.endswith(" ")
                        out.append([t, ln])
                if out:
                    out[-1][0] = out[-1][0].rstrip()
                    out = [r for r in out if r[0]]
                runs = out
            if runs and len(self.items) < MAX_ITEMS:
                self.items.append({"k": self.kind, "r": runs})
        self.runs = []
        self.kind = "li" if self.list_depth and self.kind == "li" else "p"

    def add(self, item):
        self.flush()
        if len(self.items) < MAX_ITEMS:
            self.items.append(item)

    def absurl(self, u):
        u = (u or "").strip()
        if not u or u.startswith(("javascript:", "mailto:", "tel:", "data:", "#")):
            return ""
        try:
            return urljoin(self.base, u)
        except ValueError:
            return ""

    # ---- parser callbacks
    def handle_starttag(self, tag, attrs):
        a = {k: (v or "") for k, v in attrs}
        if tag == "base" and a.get("href"):
            self.base = urljoin(self.base, a["href"])
            return
        if tag == "title":
            self.in_title = True
            return
        if tag == "meta" and a.get("http-equiv", "").lower() == "refresh":
            m = re.search(r"url\s*=\s*['\"]?([^'\";]+)", a.get("content", ""), re.I)
            if m:
                self.refresh = self.absurl(m.group(1))
            return
        if self.skip_tag:
            if tag == self.skip_tag:
                self.skip_n += 1
            return
        if tag in SKIP or "hidden" in a and tag != "input" or "display:none" in a.get("style", "").replace(" ", ""):
            if tag not in VOID:
                self.skip_tag, self.skip_n = tag, 1
            return
        if tag == "form":
            self.flush()
            act = self.absurl(a.get("action")) or self.base
            self.forms.append({"action": act, "method": (a.get("method") or "get").lower(), "hidden": {}})
            self.form = len(self.forms) - 1
        elif tag in HEAD:
            self.flush(); self.kind = "h1" if tag in ("h1", "h2") else "h"
        elif tag == "li":
            self.flush(); self.kind = "li"
        elif tag in ("ul", "ol"):
            self.flush(); self.list_depth += 1
        elif tag == "pre":
            self.flush(); self.pre += 1; self.kind = "pre"
        elif tag in BLOCK or tag in ("td", "th") and self.runs:
            if tag in ("td", "th"):
                self.runs.append(["  ", -1])
            else:
                self.flush()
        elif tag == "br":
            if self.pre:
                self.runs.append(["\n", self.link])
            else:
                k = self.kind; self.flush(); self.kind = k
        elif tag == "hr":
            self.add({"k": "hr"})
        elif tag == "a":
            href = self.absurl(a.get("href"))
            if href:
                self.links.append(href); self.link = len(self.links) - 1; self.link_has_text = False
        elif tag == "img":
            src = self.absurl(a.get("src") or a.get("data-src"))
            try:
                w, h = int(re.sub(r"\D", "", a.get("width", "")) or 0), int(re.sub(r"\D", "", a.get("height", "")) or 0)
            except ValueError:
                w = h = 0
            alt = ascii_text(a.get("alt", "")).strip()
            if src and not (0 < w < 24 or 0 < h < 16) and not src.lower().split("?")[0].endswith(".svg"):
                # pictures inside a line of text become their own block, like Mosaic did
                k, runs = self.kind, self.runs
                self.flush()
                if len(self.items) < MAX_ITEMS:
                    self.items.append({"k": "img", "src": src, "alt": alt[:60], "w": w, "h": h, "l": self.link})
                if self.link >= 0:
                    self.link_has_text = True
                self.kind = k
            elif alt and self.link >= 0:
                self.runs.append([alt, self.link]); self.link_has_text = True
        elif tag == "input":
            t = (a.get("type") or "text").lower()
            if self.form < 0:
                return
            if t == "hidden" and a.get("name"):
                self.forms[self.form]["hidden"][a["name"]] = a.get("value", "")
            elif t in ("text", "search", "email", "url", "tel", "number", "") and a.get("name"):
                label = ascii_text(a.get("placeholder") or a.get("aria-label") or a.get("title") or "")[:40]
                self.add({"k": "input", "f": self.form, "n": a["name"], "v": ascii_text(a.get("value", ""))[:80], "lab": label})
            elif t == "submit" and a.get("name") and a.get("value"):
                self.forms[self.form].setdefault("submit", {a["name"]: a["value"]})

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
            return
        if self.skip_tag:
            if tag == self.skip_tag:
                self.skip_n -= 1
                if self.skip_n <= 0:
                    self.skip_tag = None
            return
        if tag == "a":
            self.link = -1
        elif tag in HEAD or tag == "li":
            self.flush()
        elif tag in ("ul", "ol"):
            self.flush(); self.list_depth = max(0, self.list_depth - 1)
        elif tag == "pre":
            self.flush(); self.pre = max(0, self.pre - 1)
        elif tag in BLOCK:
            self.flush()
            if tag == "form":
                self.form = -1

    def handle_data(self, data):
        if self.in_title:
            self.title += data
            return
        if self.skip_tag:
            return
        t = ascii_text(data)
        if t:
            self.runs.append([t, self.link])

    def close(self):
        super().close()
        self.flush()


def _open(url, limit, accept):
    p = urlparse(url)
    if p.scheme not in ("http", "https") or not p.hostname:
        raise ValueError("Only http:// and https:// addresses")
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": accept, "Accept-Language": "en-US,en;q=0.8",
                                               "Accept-Encoding": "identity"})
    ctx = ssl.create_default_context()
    r = urllib.request.urlopen(req, timeout=TIMEOUT, context=ctx)
    data = r.read(limit + 1)
    return r, data[:limit], len(data) > limit


def normalize(url):
    url = (url or "").strip()
    if not url:
        raise ValueError("No address")
    if " " in url or ("." not in url and not url.startswith(("http://", "https://"))):
        return None  # not an address: treat it as a search
    if not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", url):
        url = "http://" + url
    return url


def fetch_page(url, form=None):
    """Returns {"ok", "url", "title", "items", "links", "forms", "bytes", "type"}."""
    if form:  # submit a GET form: {"action", "fields": {...}}
        p = urlparse(form["action"])
        q = urlencode([(str(k)[:100], str(v)[:300]) for k, v in form.get("fields", {}).items()])
        url = urlunparse(p._replace(query=q, fragment=""))
    try:
        r, data, cut = _open(url, MAX_PAGE, "text/html,text/plain;q=0.9,image/*;q=0.5,*/*;q=0.1")
    except urllib.error.HTTPError as e:
        return {"ok": False, "msg": "Server said %d %s" % (e.code, (e.reason or "")[:30]), "url": url}
    except urllib.error.URLError as e:
        reason = e.reason
        if isinstance(reason, socket.gaierror):
            return {"ok": False, "msg": "Unable to locate host", "url": url}
        if isinstance(reason, (socket.timeout, TimeoutError)):
            return {"ok": False, "msg": "Connection timed out", "url": url}
        if isinstance(reason, ssl.SSLError):
            return {"ok": False, "msg": "Secure connection failed", "url": url}
        return {"ok": False, "msg": "Connection refused", "url": url}
    except (socket.timeout, TimeoutError):
        return {"ok": False, "msg": "Connection timed out", "url": url}
    except ValueError as e:
        return {"ok": False, "msg": str(e)[:60], "url": url}
    final = r.geturl()
    ctype = (r.headers.get("Content-Type") or "").lower()
    if ctype.startswith("image/"):
        return {"ok": True, "url": final, "title": final.rsplit("/", 1)[-1][:60] or "Image", "type": "image",
                "items": [{"k": "img", "src": final, "alt": "", "w": 0, "h": 0, "l": -1}], "links": [], "forms": [], "bytes": len(data)}
    if not (ctype.startswith("text/") or "html" in ctype or "xml" in ctype or not ctype):
        return {"ok": False, "msg": "Can't show " + ctype.split(";")[0][:30], "url": final}
    m = re.search(r"charset=([\w-]+)", ctype)
    cs = m.group(1) if m else None
    if not cs:
        mm = re.search(rb"<meta[^>]+charset=[\"']?([\w-]+)", data[:4096], re.I)
        cs = mm.group(1).decode() if mm else "utf-8"
    try:
        text = data.decode(cs, "replace")
    except LookupError:
        text = data.decode("utf-8", "replace")
    if ctype.startswith("text/plain"):
        items = [{"k": "pre", "r": [[ascii_text(chunk), -1]]} for chunk in text.split("\n\n")[:MAX_ITEMS] if chunk.strip()]
        return {"ok": True, "url": final, "title": final.rsplit("/", 1)[-1][:60], "items": items, "links": [], "forms": [],
                "bytes": len(data), "type": "text"}
    p = Simplifier(final)
    try:
        p.feed(text)
        p.close()
    except Exception:  # a broken page still gives us whatever came before the break
        p.flush()
    if cut:
        p.items.append({"k": "p", "r": [["[Page too long; the rest was left off.]", -1]]})
    title = ascii_text(html.unescape(re.sub(r"\s+", " ", p.title))).strip()[:80]
    return {"ok": True, "url": final, "title": title or final, "items": p.items, "links": p.links[:4000],
            "forms": p.forms[:40], "bytes": len(data), "type": "html", "refresh": p.refresh}


def fetch_image(url, maxw=200, maxh=240):
    """Fetch a picture and turn it into a dithered 1-bit bitmap, packed 8 pixels per byte (MSB first, 1 = dark)."""
    try:
        from PIL import Image
    except ImportError:
        return {"ok": False, "msg": "no PIL"}
    try:
        r, data, cut = _open(url, MAX_IMG, "image/png,image/jpeg,image/gif,image/webp,image/*;q=0.8")
        if cut:
            return {"ok": False, "msg": "too big"}
        im = Image.open(io.BytesIO(data))
        im.seek(0)
        if im.mode in ("RGBA", "LA", "P"):
            im = im.convert("RGBA")
            bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
            bg.alpha_composite(im)
            im = bg
        im = im.convert("L")
        maxw, maxh = max(8, min(int(maxw), 240)), max(8, min(int(maxh), 320))
        w, h = im.size
        s = min(maxw / w, maxh / h, 1.0)
        nw, nh = max(1, round(w * s)), max(1, round(h * s))
        im = im.resize((nw, nh), Image.LANCZOS if hasattr(Image, "LANCZOS") else Image.BICUBIC)
        bw = im.convert("1")  # Floyd-Steinberg dithering, 255 = white
        raw = bw.tobytes()    # rows padded to whole bytes, 1 = white
        inv = bytes(b ^ 0xFF for b in raw)
        return {"ok": True, "w": nw, "h": nh, "bits": base64.b64encode(inv).decode()}
    except Exception as e:
        return {"ok": False, "msg": str(e)[:40]}
