"""
FarmDash for the Brown Box (Tools > FarmDash): markets, weather and the spray window, NWS alerts,
the nearest river gauges, key USDA report dates and ag headlines, boiled down for the 240x320 LCD.

Everything comes straight from free public sources. No accounts, keys or passwords:
  futures       Yahoo Finance chart data (delayed quotes)
  weather       Open-Meteo
  alerts        National Weather Service (api.weather.gov)
  rivers        NOAA National Water Prediction Service, the gauges nearest home
  news          Google News RSS searches
  key dates     the USDA report calendar below, plus weekly reports worked out from the date

Home (town, lat/lon, time zone) comes from the box: SETUP > Receiver > Home Location.
To change the markets, news searches or rivers, copy farmdash.json next to this file and edit it.
"""
import concurrent.futures as cf, datetime as dt, html, json, math, os, re, threading, time, urllib.error, urllib.parse, urllib.request
import xml.etree.ElementTree as ET

UA = "Mozilla/5.0 (BrownBox FarmDash; Raspberry Pi)"
_cache, _lock = {}, threading.Lock()
HERE = os.path.dirname(os.path.abspath(__file__))

# ---------------------------------------------------------------- defaults (farmdash.json overrides any of these)
DEFAULTS = {
    "markets": [
        {"sym": "ZC=F", "label": "Corn", "group": "Grains", "fmt": "cents"},
        {"sym": "ZS=F", "label": "Soybeans", "group": "Grains", "fmt": "cents"},
        {"sym": "ZW=F", "label": "Wheat", "group": "Grains", "fmt": "cents"},
        {"sym": "KE=F", "label": "KC Wheat", "group": "Grains", "fmt": "cents"},
        {"sym": "ZM=F", "label": "Soy Meal", "group": "Grains", "dec": 1},
        {"sym": "ZL=F", "label": "Soy Oil", "group": "Grains", "dec": 2},
        {"sym": "ZR=F", "label": "Rough Rice", "group": "Grains", "dec": 2},
        {"sym": "CT=F", "label": "Cotton", "group": "Softs", "dec": 2},
        {"sym": "LE=F", "label": "Live Cattle", "group": "Livestock", "dec": 2},
        {"sym": "GF=F", "label": "Feeder Cattle", "group": "Livestock", "dec": 2},
        {"sym": "HE=F", "label": "Lean Hogs", "group": "Livestock", "dec": 2},
        {"sym": "CL=F", "label": "Crude Oil", "group": "Energy", "dec": 2},
        {"sym": "HO=F", "label": "Diesel (HO)", "group": "Energy", "dec": 4},
        {"sym": "NG=F", "label": "Natural Gas", "group": "Energy", "dec": 3},
        {"sym": "DX-Y.NYB", "label": "Dollar Index", "group": "Money", "dec": 2},
        {"sym": "ES=F", "label": "S&P 500", "group": "Money", "dec": 0},
        {"sym": "GC=F", "label": "Gold", "group": "Money", "dec": 1},
    ],
    "news": [
        {"title": "Grains", "q": "corn OR soybeans OR wheat futures"},
        {"title": "Cotton", "q": "cotton market"},
        {"title": "Livestock", "q": "cattle OR hogs futures"},
        {"title": "Farm Policy", "q": "USDA farm bill"},
        {"title": "Weather", "q": "crop weather outlook"},
    ],
    "rivers": "auto",        # "auto" = the gauges nearest home, or a list like [{"id": "STLM7", "label": "St. Louis"}]
    "river_miles": 60,
    "dates": [],             # your own: [{"d": "2027-04-01", "w": "Start planting"}]
}
# USDA's big reports (from usda.gov/wasde and the NASS calendar), Central time
USDA_DATES = [
    ("2027-01-12", "11:00", "WASDE + Crop Production Annual + Grain Stocks"), ("2027-02-10", "11:00", "WASDE"),
    ("2027-03-10", "11:00", "WASDE"), ("2027-03-31", "11:00", "Prospective Plantings + Grain Stocks"),
    ("2027-04-09", "11:00", "WASDE"), ("2027-05-12", "11:00", "WASDE + first new-crop balance sheets"),
    ("2027-06-11", "11:00", "WASDE"), ("2027-06-30", "11:00", "Acreage + Grain Stocks"),
    ("2027-07-09", "11:00", "WASDE"), ("2027-08-12", "11:00", "WASDE + Crop Production"),
    ("2027-09-10", "11:00", "WASDE + Crop Production"), ("2027-10-08", "11:00", "WASDE + Crop Production"),
    ("2027-11-10", "11:00", "WASDE + Crop Production"), ("2027-12-10", "11:00", "WASDE"),
]


def config():
    cfg = dict(DEFAULTS)
    for p in (os.path.join(HERE, "farmdash.json"), os.path.expanduser("~/brownbox/farmdash.json")):
        try:
            with open(p, encoding="utf-8") as f:
                cfg.update(json.load(f))
        except (OSError, ValueError):
            pass
    return cfg


def _fetch(url, timeout):
    h = {"User-Agent": UA, "Accept": "application/json, application/xml, text/plain, */*"}
    return urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout).read(4_000_000)


def get(url, ttl, kind="json", timeout=20):
    """Fetch with a per-URL cache. If the source is down, the last good copy is kept."""
    now = time.time()
    with _lock:
        hit = _cache.get(url)
    if hit and now - hit[0] < ttl:
        return hit[1]
    try:
        raw = _fetch(url, timeout)
        data = json.loads(raw) if kind == "json" else raw.decode("utf-8", "replace")
        with _lock:
            _cache[url] = (now, data)
        return data
    except Exception:
        return hit[1] if hit else None


def ascii(s):
    s = html.unescape(str(s or ""))
    for a, b in (("‘", "'"), ("’", "'"), ("“", '"'), ("”", '"'), ("–", "-"), ("—", "-"), ("·", "-"), ("°", " deg"), ("…", "...")):
        s = s.replace(a, b)
    return "".join(c for c in s if 32 <= ord(c) < 127).strip()


def num(v, d=2):
    try:
        return round(float(v), d)
    except (TypeError, ValueError):
        return None


# ---------------------------------------------------------------- pieces
def markets(cfg):
    def one(m):
        d = get("https://query1.finance.yahoo.com/v8/finance/chart/" + urllib.parse.quote(m["sym"]) + "?range=1mo&interval=1d", 240) or {}
        try:
            r = d["chart"]["result"][0]
        except (KeyError, IndexError, TypeError):
            return None
        meta = r.get("meta") or {}
        ts, raw = r.get("timestamp") or [], ((r.get("indicators") or {}).get("quote") or [{}])[0].get("close") or []
        pts = [(t, c) for t, c in zip(ts, raw) if c is not None]
        cl = [c for _, c in pts]
        p = meta.get("regularMarketPrice")
        if p is None:
            return None
        # yesterday's settle: the last daily bar before the one today's price belongs to
        day = lambda t: dt.datetime.utcfromtimestamp(t + (meta.get("gmtoffset") or 0)).date()
        now = day(meta.get("regularMarketTime") or (pts[-1][0] if pts else 0))
        older = [c for t, c in pts if day(t) < now]
        prev = older[-1] if older else None
        chg = p - prev if prev is not None else None
        return {"l": ascii(m.get("label", m["sym"]))[:18], "g": m.get("group", ""), "f": m.get("fmt", "num"), "dec": m.get("dec", 2),
                "p": num(p, 4), "c": num(chg, 4), "pct": num(chg / prev * 100, 2) if chg is not None and prev else None,
                "n": ascii(meta.get("shortName") or m.get("label", ""))[:40], "cl": [num(v, 4) for v in cl[-30:]]}
    mk = [m for m in cfg.get("markets", []) if m.get("sym")][:30]
    with cf.ThreadPoolExecutor(8) as ex:
        return [x for x in ex.map(one, mk) if x]


def dates(cfg, tz):
    today = dt.date.today()
    out = [{"d": d, "t": t, "w": w, "cat": "USDA"} for d, t, w in USDA_DATES if d >= today.isoformat()]
    for x in cfg.get("dates") or []:
        if str(x.get("d", "")) >= today.isoformat():
            out.append({"d": str(x["d"])[:10], "t": str(x.get("t", ""))[:5], "w": ascii(x.get("w", ""))[:70], "cat": "Mine"})
    # the weekly ones: Export Sales every Thursday 7:30, Crop Progress Mondays 3:00 from April through November
    for i in range(0, 15):
        d = today + dt.timedelta(days=i)
        if d.weekday() == 3:
            out.append({"d": d.isoformat(), "t": "7:30", "w": "Export Sales", "cat": "USDA"})
        if d.weekday() == 0 and 4 <= d.month <= 11:
            out.append({"d": d.isoformat(), "t": "15:00", "w": "Crop Progress", "cat": "USDA"})
    out.sort(key=lambda x: (x["d"], x["t"].zfill(5)))
    return out[:14]


def weather(cfg):
    L = cfg.get("location") or {}
    lat, lon = L["lat"], L["lon"]
    p = {"latitude": lat, "longitude": lon, "timezone": L.get("tz", "America/Chicago"), "temperature_unit": "fahrenheit", "wind_speed_unit": "mph",
         "precipitation_unit": "inch", "forecast_days": 7, "past_days": 7,
         "current": "temperature_2m,relative_humidity_2m,dew_point_2m,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m",
         "hourly": "temperature_2m,precipitation_probability,wind_speed_10m,soil_temperature_6cm",
         "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset"}
    w = get("https://api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(p), 900) or {}
    if not w.get("current"):
        return None
    D, H, cur = w.get("daily", {}), w.get("hourly", {}), w["current"]
    today = cur["time"][:10]
    ti = D.get("time", []).index(today) if today in D.get("time", []) else 7
    days = []
    for i in range(ti, min(ti + 7, len(D.get("time", [])))):
        days.append({"d": D["time"][i], "hi": num(D["temperature_2m_max"][i], 0), "lo": num(D["temperature_2m_min"][i], 0),
                     "r": num(D["precipitation_sum"][i]), "pop": D["precipitation_probability_max"][i], "wc": D["weather_code"][i], "w": num(D["wind_speed_10m_max"][i], 0)})
    # 36-hour spray window, one letter an hour: G good, W windy, C calm (inversion risk), R rain likely, T too hot/cold
    hi = next((i for i, t in enumerate(H.get("time", [])) if t >= cur["time"][:13]), 0)
    spray = ""
    for i in range(hi, min(hi + 36, len(H.get("time", [])))):
        ws, pp, tt = H["wind_speed_10m"][i] or 0, H["precipitation_probability"][i] or 0, H["temperature_2m"][i] or 60
        spray += "R" if pp >= 40 else "W" if ws > 10 else "C" if ws < 3 else "T" if tt < 40 or tt > 90 else "G"
    soil = H.get("soil_temperature_6cm", [None])[hi] if H.get("soil_temperature_6cm") else None
    return {"t": num(cur.get("temperature_2m"), 0), "rh": cur.get("relative_humidity_2m"), "dew": num(cur.get("dew_point_2m"), 0), "wc": cur.get("weather_code"),
            "p": num((cur.get("pressure_msl") or 0) * 0.02953, 2), "ws": num(cur.get("wind_speed_10m"), 0), "wd": cur.get("wind_direction_10m"),
            "wg": num(cur.get("wind_gusts_10m"), 0), "days": days, "rain7": num(sum(x or 0 for x in D.get("precipitation_sum", [])[max(0, ti - 7):ti])),
            "sunrise": (D.get("sunrise") or [""])[ti][-5:] if ti < len(D.get("sunrise") or []) else "", "sunset": (D.get("sunset") or [""])[ti][-5:] if ti < len(D.get("sunset") or []) else "",
            "spray": spray, "spray_hour": cur["time"][11:13], "soil": num(soil, 0)}


def alerts(cfg):
    L = cfg.get("location") or {}
    d = get("https://api.weather.gov/alerts/active?point=%.4f,%.4f" % (L["lat"], L["lon"]), 300) or {}
    out = []
    for f in (d.get("features") or [])[:6]:
        pr = f.get("properties") or {}
        out.append({"e": ascii(pr.get("event")), "h": ascii(pr.get("headline"))[:160], "end": (pr.get("ends") or pr.get("expires") or "")[:16]})
    return out


def rivers(cfg, lat, lon):
    rs = cfg.get("rivers") or "auto"
    auto = rs == "auto"
    if auto:  # the gauges nearest home that have flood stages
        mi = float(cfg.get("river_miles", 60))
        dy, dx = mi / 69.0, mi / (69.0 * max(0.2, math.cos(math.radians(lat))))
        q = urllib.parse.urlencode({"bbox.xmin": round(lon - dx, 3), "bbox.ymin": round(lat - dy, 3), "bbox.xmax": round(lon + dx, 3), "bbox.ymax": round(lat + dy, 3), "srid": "EPSG_4326"})
        g = get("https://api.water.noaa.gov/nwps/v1/gauges?" + q, 21600) or {}
        near = []
        for x in g.get("gauges") or []:
            ob = (x.get("status") or {}).get("observed") or {}
            if (ob.get("primary") or -999) <= -999 or ob.get("floodCategory") in (None, "not_defined") or ob.get("primaryUnit") != "ft":
                continue
            d = math.hypot(x["latitude"] - lat, (x["longitude"] - lon) * math.cos(math.radians(lat)))
            near.append((d, x))
        near.sort(key=lambda t: t[0])
        rs, per = [], {}
        for _, x in near[:30]:
            m = re.match(r"(.+?)\s+(?:at|near|below|above|nr)\s+(.+)", x.get("name", ""), re.I)
            river, place = (m.group(1), m.group(2)) if m else (x.get("name", ""), x.get("lid", ""))
            place = re.sub(r"\s+[A-Z]{2}\b.*$", "", place)
            if per.get(river, 0) >= 2:  # two gauges per river at most, so one creek can't fill the page
                continue
            per[river] = per.get(river, 0) + 1
            rs.append({"id": x["lid"], "label": place, "river": river})

    def one(r):
        gid = re.sub(r"[^A-Za-z0-9]", "", r.get("id", ""))
        g = get("https://api.water.noaa.gov/nwps/v1/gauges/" + gid, 1800) or {}
        st = g.get("status") or {}
        ob, fc = st.get("observed") or {}, st.get("forecast") or {}
        fl = ((g.get("flood") or {}).get("categories") or {})
        s = ob.get("primary")
        if s is None or s <= -999:
            return None
        stage = lambda k: (lambda v: v if isinstance(v, (int, float)) and v > -999 else None)((fl.get(k) or {}).get("stage"))
        if auto and stage("minor") is None:
            return None
        return {"l": ascii(r.get("label", gid)), "riv": ascii(r.get("river", "")), "s": num(s, 1), "f": num(fc.get("primary"), 1) if (fc.get("primary") or -999) > -999 else None,
                "fd": (fc.get("validTime") or "")[:10], "act": stage("action"), "fs": stage("minor"),
                "cat": (ob.get("floodCategory") or "").replace("_", " "), "t": (ob.get("validTime") or "")[:16]}
    with cf.ThreadPoolExecutor(6) as ex:
        return [x for x in ex.map(one, rs[:12]) if x][:8]


def news(cfg):
    out, seen = [], set()
    groups = [g for g in (cfg.get("news") or []) if g.get("q") or g.get("url")][:6]

    def one(g):
        u = g.get("url") or "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": g["q"] + " when:%dd" % g.get("days", 3), "hl": "en-US", "gl": "US", "ceid": "US:en"})
        t = get(u, 900, "text") or ""
        try:
            root = ET.fromstring(t.encode("utf-8", "replace"))
        except ET.ParseError:
            return []
        items = []
        for it in root.iter("item"):
            title = ascii(it.findtext("title"))
            src = ascii(it.findtext("source") or "")
            if src and title.endswith(" - " + src):
                title = title[: -len(src) - 3]
            items.append({"g": ascii(g.get("title", "News"))[:16], "t": title[:150], "s": src[:24], "d": (it.findtext("pubDate") or "")[5:16]})
            if len(items) >= 6:
                break
        return items
    with cf.ThreadPoolExecutor(6) as ex:
        for lst in ex.map(one, groups):
            for x in lst:
                k = x["t"].lower()[:60]
                if k not in seen:
                    seen.add(k); out.append(x)
    return out[:36]


def geocode(q):
    """Town or ZIP -> places, for SETUP > Receiver > Home Location (Open-Meteo geocoder, no key)."""
    q = str(q or "").strip()[:60]
    if not q:
        return {"ok": True, "results": []}
    d = get("https://geocoding-api.open-meteo.com/v1/search?" + urllib.parse.urlencode({"name": q, "count": 10, "language": "en", "format": "json"}), 86400) or {}
    keep = ("name", "admin1", "admin2", "country", "country_code", "latitude", "longitude", "timezone")
    return {"ok": True, "results": [{k: r.get(k) for k in keep} for r in (d.get("results") or [])[:10]]}


_snap = {}
_snap_lock = threading.Lock()


def snapshot(q=None):
    """Everything for the LCD in one answer, for one home. Built at most once a minute; each source keeps its own cache."""
    q = q or {}
    try:
        lat, lon = max(-90.0, min(90.0, float(q.get("lat")))), max(-180.0, min(180.0, float(q.get("lon"))))
    except (TypeError, ValueError):
        lat, lon = 42.0347, -93.6199
    tz = re.sub(r"[^A-Za-z0-9_/+-]", "", str(q.get("tz") or "America/Chicago"))[:40]
    name = ascii(q.get("name") or "")[:20]
    key = "%.3f,%.3f" % (lat, lon)
    with _snap_lock:
        hit = _snap.get(key)
        if hit and time.time() - hit[0] < 60:
            return hit[1]
        cfg, L = config(), {"lat": lat, "lon": lon, "tz": tz}
        c2 = dict(cfg, location=L)
        jobs = {"markets": lambda: markets(cfg), "dates": lambda: dates(cfg, tz), "wx": lambda: weather(c2), "alerts": lambda: alerts(c2),
                "rivers": lambda: rivers(cfg, lat, lon), "news": lambda: news(cfg)}
        out = {"ok": True, "title": "FarmDash", "place": name, "made": dt.datetime.now().strftime("%H:%M")}
        with cf.ThreadPoolExecutor(len(jobs)) as ex:
            fut = {k: ex.submit(f) for k, f in jobs.items()}
            for k, f in fut.items():
                try:
                    out[k] = f.result(timeout=40)
                except Exception:
                    out[k] = None
        if not any(out.get(k) for k in jobs):
            out.update(ok=False, msg="No internet?")
        _snap.clear()
        _snap[key] = (time.time(), out)
        return out
