var API_URL = "/api";
var PUSH_URL = "https://sky-above.shiranc86.workers.dev";
// ראו lib/licensed.mjs
globalThis.LICENSED_ONLY = false;
globalThis.NEEDS_OK = ["adsb.fi", "adsbdb", "Planespotters", "Open-Meteo"];
globalThis.ROUTE_OUT = false;
globalThis.ESRI_KEY = "";
globalThis.CARTO_KEY = "";
globalThis.srcOff = n => LICENSED_ONLY && (n === "Esri" ? !ESRI_KEY : n === "CARTO" ? !CARTO_KEY : NEEDS_OK.includes(n));
