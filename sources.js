// מקורות ורישיונות (MKT-14): כל מי שהאפליקציה לוקחת ממנו נתונים, מפות, תמונות או קוד, במסך אחד.
// מקור חדש בקוד חייב שורה כאן; tests/sources.test.mjs בודק את זה מול הכתובות שבקוד.
// שורה: שם, אתר, תנאים, מה לוקחים (עברית, אנגלית), רישיון (עברית, אנגלית). "לפי תנאי האתר" = אין שם רישיון מוכר בשם.
(function () {
  const SITE = ["לפי תנאי האתר", "Under the site's own terms"];
  const G = [
    [["מיקומי מטוסים", "Aircraft positions"], [
      ["adsb.fi", "https://adsb.fi", "https://github.com/adsbfi/opendata", ["מיקומי מטוסים בזמן אמת", "Live aircraft positions"], ["לשימוש אישי ולא מסחרי, לפי תנאי adsb.fi", "Personal, non-commercial use, under adsb.fi's terms"]],
      ["adsb.lol", "https://adsb.lol", "https://opendatacommons.org/licenses/odbl/1-0/", ["מיקומי מטוסים בזמן אמת", "Live aircraft positions"], ["ODbL 1.0", "ODbL 1.0"]],
      ["Flight data: FlyItalyADSB (flyitalyadsb.com), CC BY-SA 4.0", "https://flyitalyadsb.com", "https://creativecommons.org/licenses/by-sa/4.0/", ["מיקומי מטוסים בזמן אמת", "Live aircraft positions"], ["CC BY-SA 4.0. הנתונים מאוחדים עם מקורות אחרים", "CC BY-SA 4.0. Merged with other sources"]]]],
    [["פרטי טיסות", "Flight details"], [
      ["adsbdb", "https://www.adsbdb.com", "https://github.com/mrjackwills/adsbdb", ["מאיפה ולאן. נתוני המסלולים הם עבודה של David Taylor, Edinburgh ו-Jim Mason, Glasgow", "Where from and where to. The flight route data is the work of David Taylor, Edinburgh and Jim Mason, Glasgow"], SITE],
      ["data.gov.il", "https://data.gov.il", "https://data.gov.il/he/terms-of-use", ["לוח הטיסות של נתב\"ג, מרשות שדות התעופה", "The Ben Gurion flight board, from the Israel Airports Authority"], ["מסומן במאגר כפתוח (Other Open), לפי תנאי האתר", "Marked as open in the dataset (Other Open), under the site's terms"]],
      ["Planespotters.net", "https://www.planespotters.net", "https://www.planespotters.net/photo/api", ["תמונות מטוסים. הזכויות של הצלם, ששמו מופיע ליד התמונה", "Plane photos. © the photographer named next to each photo"], SITE]]],
    [["מפות", "Maps"], [
      ["GeoNames", "https://www.geonames.org", "https://creativecommons.org/licenses/by/4.0/", ["שמות יישובים ומיקומם, לחיפוש יישוב. הרשימה קוצרה ותוקנה", "Town names and places, for the town search. The list was shortened and corrected"], ["CC BY 4.0", "CC BY 4.0"]],
      ["© OpenStreetMap contributors", "https://www.openstreetmap.org/copyright", "https://opendatacommons.org/licenses/odbl/1-0/", ["מפת גיבוי כששאר המפות לא זמינות", "Fallback map when the other maps are unavailable"], ["ODbL 1.0", "ODbL 1.0"]],
      ["© CARTO", "https://carto.com/attributions", "https://carto.com/legal/basemap-terms/", ["מפות השטח, הרחובות והלילה כשהמפה של Esri לא זמינה, ושמות היישובים על הלוויין, על בסיס © OpenStreetMap contributors (ODbL)", "The Terrain, Streets and Night maps when the Esri map is unavailable, and place names on the satellite map, based on © OpenStreetMap contributors (ODbL)"], SITE],
      ["Powered by Esri", "https://www.esri.com", "https://www.esri.com/en-us/legal/terms/data-attributions", ["מפת שטח, רחובות, לוויין ומפה כהה. מקורות: HERE, Garmin, FAO, NOAA, USGS, © OpenStreetMap contributors (ODbL), Maxar, Earthstar Geographics", "Terrain, street, satellite and dark maps. Sources: HERE, Garmin, FAO, NOAA, USGS, © OpenStreetMap contributors (ODbL), Maxar, Earthstar Geographics"], SITE]]],
    [["מזג אוויר וחלל", "Weather and space"], [
      ["Weather data by Open-Meteo.com", "https://open-meteo.com", "https://open-meteo.com/en/license", ["עננים, ראות, רוח ואיכות אוויר. איכות האוויר מבוססת על CAMS של Copernicus", "Clouds, visibility, wind and air quality. Air quality is based on CAMS (Copernicus)"], ["CC BY 4.0. הנתונים מעובדים", "CC BY 4.0. Data is processed"]],
      ["CelesTrak", "https://celestrak.org", "https://celestrak.org/usage-policy.php", ["מסלול תחנת החלל", "The space station's orbit"], SITE]]],
    [["קוד וגופנים", "Code and fonts"], [
      ["Leaflet", "https://leafletjs.com", "vendor/leaflet-LICENSE.txt", ["תצוגת המפה", "Map display"], ["BSD 2-Clause", "BSD 2-Clause"]],
      ["satellite.js", "https://github.com/shashwatak/satellite-js", "https://github.com/shashwatak/satellite-js/blob/develop/LICENSE.md", ["חישוב המעבר של תחנת החלל", "Space station pass times"], ["MIT", "MIT"]],
      ["Rubik", "https://fonts.google.com/specimen/Rubik", "fonts/OFL.txt", ["הגופן", "The font"], ["SIL OFL 1.1", "SIL OFL 1.1"]],
      ["Fredoka", "https://fonts.google.com/specimen/Fredoka", "fonts/OFL.txt", ["גופן הכותרות", "The heading font"], ["SIL OFL 1.1", "SIL OFL 1.1"]]]]
  ];
  const en = document.documentElement.lang !== "he", n = en ? 1 : 0, title = ["מקורות ורישיונות", "Sources and licenses"][n];
  const ext = u => /^https:/.test(u) ? ' target="_blank" rel="noopener"' : "";
  document.title = title + " · Sky Above";
  document.getElementById("t").textContent = title;
  // שואלים את השרת מה כבוי ואם יש מפתח מפה, כמו שהמפה שואלת. עד שיש תשובה, או כשאין, הקרדיט של המפות מוצג
  let known = false;
  const off = k => (known || (k !== "Esri" && k !== "CARTO")) && globalThis.srcOff?.(k);
  const draw = () => document.getElementById("body").innerHTML = `<p>${["הנתונים, המפות והתמונות מגיעים מהמקורות האלה. תודה להם.", "The data, maps and photos come from these sources. Thank you to all of them."][n]}</p>`
    + G.map(([h, rows]) => [h, rows.filter(([name]) => !["adsb.fi", "adsb.lol", "FlyItalyADSB", "adsbdb", "data.gov.il", "Planespotters", "Open-Meteo", "CelesTrak", "Esri", "CARTO", "OpenStreetMap"].some(k => name.includes(k) && off(k)))]).filter(([, rows]) => rows.length).map(([h, rows]) => `<h2>${h[n]}</h2><ul class="src">${rows.map(([name, home, terms, use, lic]) => `<li><a href="${home}"${ext(home)}><bdi>${name}</bdi></a><br>${use[n]}.<br>${["רישיון", "License"][n]}: <a href="${terms}"${ext(terms)}>${lic[n]}</a></li>`).join("")}</ul>`).join("")
    + `<p class="hint">${["הנתונים עלולים להיות חסרים או לאחר. לא לניווט.", "Data can be missing or late. Not for navigation."][n]}</p>`;
  draw();
  fetch("/api/map-config", { cache: "no-store", signal: AbortSignal.timeout?.(6000) }).then(r => r.ok ? r.json() : Promise.reject())
    .then(j => { globalThis.ESRI_KEY = j.esriKey || ""; globalThis.CARTO_KEY = j.cartoKey || ""; globalThis.SRC_OFF = Array.isArray(j.off) ? j.off : []; known = true; draw(); }).catch(() => {});
  if (en) { const b = document.querySelector(".back"); b.setAttribute("aria-label", "Back"); b.textContent = "←"; }
})();
