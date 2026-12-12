// ===== HOME LOCATION — where the box lives: radar, FarmDash weather and rivers, the GPS simulator =====
// SETUP > Receiver > Home Location. Type a town or ZIP, pick it from the list. The town lookup is the free
// Open-Meteo geocoder (no key); the nearest NEXRAD radar is picked from the list below.
'use strict';
const NEXRAD = [["KABR",45.456,-98.413,"ABERDEEN"],["KABX",35.15,-106.824,"ALBUQUERQUE"],["KAKQ",36.984,-77.007,"NORFOLK"],["KAMA",35.233,-101.709,"AMARILLO"],["KAMX",25.611,-80.413,"MIAMI"],["KAPX",44.906,-84.72,"NCL MICHIGAN"],["KARX",43.823,-91.191,"LA CROSSE"],["KATX",48.195,-122.496,"SEATTLE"],["KBBX",39.496,-121.632,"BEALE AFB"],["KBGM",42.2,-75.985,"BINGHAMTON"],["KBHX",40.498,-124.292,"EUREKA (BUNKER"],["KBIS",46.771,-100.76,"BISMARCK"],["KBLX",45.854,-108.607,"BILLINGS"],["KBMX",33.172,-86.77,"BIRMINGHAM"],["KBOX",41.956,-71.137,"BOSTON"],["KBRO",25.916,-97.419,"BROWNSVILLE"],["KBUF",42.949,-78.737,"BUFFALO"],["KBYX",24.597,-81.703,"KEY WEST"],["KCAE",33.949,-81.119,"COLUMBIA"],["KCBW",46.039,-67.806,"CARIBOU"],["KCBX",43.49,-116.236,"BOISE"],["KCCX",40.923,-78.004,"STATE COLLEGE"],["KCLE",41.413,-81.86,"CLEVELAND"],["KCLX",32.656,-81.042,"CHARLESTON,SC"],["KCRP",27.784,-97.511,"CORPUS CHRISTI"],["KCXX",44.511,-73.166,"BURLINGTON"],["KCYS",41.152,-104.806,"CHEYENNE"],["KDAX",38.501,-121.678,"SACRAMENTO"],["KDDC",37.761,-99.969,"DODGE CITY"],["KDFX",29.273,-100.28,"LAUGHLIN AFB"],["KDGX",32.28,-89.984,"JACKSON"],["KDIX",39.947,-74.411,"PHILADELPHIA"],["KDLH",46.837,-92.21,"DULUTH"],["KDMX",41.731,-93.723,"DES MOINES"],["KDOX",38.826,-75.44,"DOVER AFB"],["KDTX",42.7,-83.472,"DETROIT"],["KDVN",41.612,-90.581,"QUAD CITIES"],["KDYX",32.538,-99.254,"DYESS AFB"],["KEAX",38.81,-94.264,"PLEASANT HILL"],["KEMX",31.894,-110.63,"TUCSON"],["KENX",42.587,-74.064,"ALBANY"],["KEOX",31.461,-85.459,"FT RUCKER"],["KEPZ",31.873,-106.698,"EL PASO"],["KESX",35.701,-114.891,"LAS VEGAS"],["KEVX",30.565,-85.922,"EGLIN AFB"],["KEWX",29.704,-98.029,"AUSTIN"],["KEYX",35.098,-117.561,"EDWARDS AFB"],["KFCX",37.024,-80.274,"ROANOKE"],["KFDR",34.362,-98.977,"ALTUS AFB"],["KFDX",34.634,-103.619,"CANNON AFB"],["KFFC",33.363,-84.566,"ATLANTA"],["KFSD",43.588,-96.729,"SIOUX FALLS"],["KFSX",34.574,-111.198,"FLAGSTAFF"],["KFTG",39.787,-104.546,"DENVER"],["KFWS",32.573,-97.303,"DALLAS"],["KGGW",48.206,-106.625,"GLASGOW"],["KGJX",39.062,-108.214,"GRAND JUNCTION"],["KGLD",39.367,-101.7,"GOODLAND"],["KGRB",44.499,-88.111,"GREEN BAY"],["KGRK",30.722,-97.383,"FT HOOD"],["KGRR",42.894,-85.545,"GRAND RAPIDS"],["KGSP",34.883,-82.22,"GREER"],["KGWX",33.897,-88.329,"COLUMBUS AFB"],["KGYX",43.891,-70.256,"PORTLAND,ME"],["KHDC",30.52,-90.407,"HAMMOND"],["KHDX",33.077,-106.12,"HOLLOMAN AFB"],["KHGX",29.472,-95.079,"HOUSTON"],["KHNX",36.314,-119.632,"SAN JOAQUIN VA"],["KHPX",36.737,-87.285,"FT CAMPBELL"],["KHTX",34.931,-86.084,"NORTHEAST ALAB"],["KICT",37.654,-97.443,"WICHITA"],["KICX",37.591,-112.862,"CEDAR CITY"],["KILN",39.42,-83.822,"CINCINNATI"],["KILX",40.15,-89.337,"LINCOLN"],["KIND",39.707,-86.28,"INDIANAPOLIS"],["KINX",36.175,-95.564,"TULSA"],["KIWA",33.289,-111.67,"PHOENIX"],["KIWX",41.359,-85.7,"NORTHERN INDIA"],["KJAX",30.485,-81.702,"JACKSONVILLE"],["KJGX",32.675,-83.351,"ROBINS AFB"],["KJKL",37.591,-83.313,"JACKSON,KY"],["KLBB",33.654,-101.814,"LUBBOCK"],["KLCH",30.125,-93.216,"LAKE CHARLES"],["KLGX",47.117,-124.107,"LANGLEY HILL"],["KLNX",41.958,-100.576,"NORTH PLATTE"],["KLOT",41.604,-88.084,"CHICAGO"],["KLRX",40.74,-116.803,"ELKO"],["KLSX",38.699,-90.683,"ST LOUIS"],["KLTX",33.989,-78.429,"WILMINGTON"],["KLVX",37.975,-85.944,"LOUISVILLE"],["KLWX",38.976,-77.487,"STERLING"],["KLZK",34.836,-92.262,"LITTLE ROCK"],["KMAF",31.943,-102.189,"MIDLAND"],["KMAX",42.081,-122.717,"MEDFORD"],["KMBX",48.392,-100.864,"MINOT AFB"],["KMHX",34.776,-76.876,"MOREHEAD CITY"],["KMKX",42.968,-88.551,"MILWAUKEE"],["KMLB",28.113,-80.654,"MELBOURNE"],["KMOB",30.679,-88.24,"MOBILE"],["KMPX",44.849,-93.566,"MINNEAPOLIS"],["KMQT",46.531,-87.548,"MARQUETTE"],["KMRX",36.168,-83.402,"KNOXVILLE"],["KMSX",47.041,-113.986,"MISSOULA"],["KMTX",41.263,-112.448,"SALT LAKE CITY"],["KMUX",37.155,-121.898,"SAN FRANCISCO"],["KMVX",47.528,-97.325,"FARGO"],["KMXX",32.537,-85.79,"MAXWELL AFB"],["KNKX",32.919,-117.042,"SAN DIEGO"],["KNQA",35.345,-89.873,"MEMPHIS"],["KOAX",41.32,-96.367,"OMAHA"],["KOHX",36.247,-86.562,"NASHVILLE"],["KOKX",40.866,-72.864,"BROOKHAVEN"],["KOTX",47.681,-117.626,"SPOKANE"],["KPAH",37.068,-88.772,"PADUCAH"],["KPBZ",40.532,-80.218,"PITTSBURGH"],["KPDT",45.691,-118.853,"PENDLETON"],["KPOE",31.155,-92.976,"FT POLK"],["KPUX",38.459,-104.181,"PUEBLO"],["KRAX",35.665,-78.49,"RALEIGH"],["KRGX",39.754,-119.462,"RENO"],["KRIW",43.066,-108.477,"RIVERTON"],["KRLX",38.311,-81.723,"CHARLESTON,WV"],["KRTX",45.715,-122.965,"PORTLAND,OR"],["KSFX",43.106,-112.686,"POCATELLO"],["KSGF",37.235,-93.4,"SPRINGFIELD"],["KSHV",32.451,-93.841,"SHREVEPORT"],["KSJT",31.371,-100.492,"SAN ANGELO"],["KSOX",33.818,-117.636,"SANTA ANA MTS"],["KSRX",35.29,-94.362,"WESTERN ARKANS"],["KTBW",27.705,-82.402,"TAMPA"],["KTFX",47.46,-111.385,"GREAT FALLS"],["KTLH",30.397,-84.329,"TALLAHASSEE"],["KTLX",35.333,-97.278,"NORMAN"],["KTWX",38.997,-96.232,"TOPEKA"],["KTYX",43.756,-75.68,"FT DRUM"],["KUDX",44.125,-102.83,"RAPID CITY"],["KUEX",40.321,-98.442,"GRAND ISLAND"],["KVAX",30.89,-83.002,"MOODY AFB"],["KVBX",34.839,-120.398,"VANDENBERG AFB"],["KVNX",36.741,-98.127,"VANCE AFB"],["KVTX",34.412,-119.179,"LOS ANGELES"],["KVWX",38.26,-87.725,"EVANSVILLE,IN"],["KYUX",32.495,-114.657,"YUMA"],["PABC",60.792,-161.876,"BETHEL"],["PACG",56.853,-135.529,"SITKA"],["PAEC",64.511,-165.295,"NOME"],["PAHG",60.726,-151.351,"KENAI"],["PAIH",59.462,-146.301,"MIDDLETON ISLA"],["PAKC",58.679,-156.629,"KING SALMON"],["PAPD",65.035,-147.501,"FAIRBANKS FAA"],["PGUA",13.456,144.811,"ANDERSEN AFB"],["PHKI",21.894,-159.552,"SOUTH KAUAI"],["PHKM",20.125,-155.778,"KAMUELA"],["PHMO",21.133,-157.18,"MOLOKAI"],["PHWA",19.095,-155.569,"SOUTH SHORE"],["RKJK",35.924,126.622,"KUNSAN AB"],["RKSG",37.208,127.286,"CAMP HUMPHREYS"],["RODN",26.302,127.91,"KADENA AB"],["TJUA",18.116,-66.078,"SAN JUAN"]];
const HOME = {
  name: 'AMES', full: 'Ames, Iowa', lat: 42.0347, lon: -93.6199, tz: 'America/Chicago',
  load() { const h = STORE.get('home', null); if (h && isFinite(h.lat) && isFinite(h.lon)) Object.assign(this, h); this.apply(); },
  set(r) {
    const full = [r.name, r.admin1 || r.country || ''].filter(Boolean).join(', ');
    Object.assign(this, { name: r.name.toUpperCase().slice(0, 12), full, lat: +r.latitude, lon: +r.longitude, tz: r.timezone || this.tz });
    STORE.set('home', { name: this.name, full: this.full, lat: this.lat, lon: this.lon, tz: this.tz });
    this.apply(); SHELL.say('Home: ' + full);
  },
  apply() { // move the simulated tractor and the radar to the new home
    SIM.lat = this.lat; SIM.lon = this.lon;
    let best = null, bd = 1e9;
    for (const s of NEXRAD) { const d = Math.hypot(s[1] - this.lat, (s[2] - this.lon) * Math.cos(this.lat * Math.PI / 180)); if (d < bd) { bd = d; best = s; } }
    if (best) Object.assign(SITE, { id: best[0], lat: best[1], lon: best[2], name: best[3] });
  },
  query() { return 'lat=' + this.lat.toFixed(4) + '&lon=' + this.lon.toFixed(4) + '&tz=' + encodeURIComponent(this.tz) + '&name=' + encodeURIComponent(this.name); },
  results: [], looking: false,
  ask() {
    SHELL.overlay = new TextEntry('Town or ZIP code', '', false, q => {
      q = (q || '').trim(); if (!q) return;
      this.looking = true; this.results = []; SHELL.go(HOME_LIST);
      // on the Pi the helper looks it up; on a PC the browser asks the geocoder itself
      const ask = NET.mode === 'live' ? NET.http('/api/geocode?q=' + encodeURIComponent(q), null, 15000)
        : fetch('https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&format=json&name=' + encodeURIComponent(q)).then(r => r.json());
      ask.then(d => { this.results = (d && d.results) || []; })
        .catch(() => { this.results = []; SHELL.say('No answer. Is Wi-Fi on?'); })
        .finally(() => { this.looking = false; });
    }, 40);
  },
};
const SITE = { id: 'KDMX', lat: 41.731, lon: -93.723, name: 'DES MOINES' }; // nearest NEXRAD, set by HOME.apply()
const HOME_LIST = new PickList({
  left: 'SETUP', right: 'HOME', center: () => 'Pick your town', back: () => RECV_SETUP, help: '2 8 pick   5 set   CLR back',
  rows: () => HOME.results,
  empty: () => HOME.looking ? 'Looking it up...' : 'Nothing found. Press B to try another town or ZIP.',
  drawRow(r, y, c) { G.text(fitText(r.name + (r.admin1 ? ', ' + r.admin1 : ''), 146, 'm'), 4, y + 1, 'm', c); },
  detail(r, y) {
    G.text(fitText(r.name, 200, 'b'), 4, y, 'b');
    G.text(fitText([r.admin2, r.admin1, r.country_code].filter(Boolean).join(', '), 200, 's'), 4, y + 18, 's');
    G.text(r.latitude.toFixed(3) + ', ' + r.longitude.toFixed(3), 4, y + 31, 's');
  },
  softs: () => [
    { i: 0, label: 'Set', icon: 'enter', needsRow: true, act: r => { HOME.set(r); SHELL.go(RECV_SETUP); } },
    { i: 1, label: 'Search', icon: 'arrow', act: () => HOME.ask() },
    { i: 6, label: 'Back', icon: 'back' },
  ],
});
