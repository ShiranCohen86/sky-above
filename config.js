var API_URL = "/api";
var PUSH_URL = "https://sky-above.shiranc86.workers.dev";
// ראו lib/licensed.mjs
Object.assign(globalThis, { LICENSED_ONLY: false, NEEDS_OK: ["adsb.fi", "adsbdb", "Planespotters", "Open-Meteo"], ROUTE_OUT: false, ESRI_KEY: "", CARTO_KEY: "", SRC_OFF: [],
srcOff: n => SRC_OFF.includes(n) || LICENSED_ONLY && (n === "Esri" ? !ESRI_KEY : n === "CARTO" ? !CARTO_KEY : NEEDS_OK.includes(n)) });
