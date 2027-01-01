// השמיים מעלינו: מכסת אריחי המפה (OPS-tile-quota). נטען אחרי הפתיחה, גם במצב חיסכון בנתונים.
// app.js סופר ב-TILES כמה אריחים כל שכבה ביקשה, לפי תבנית הכתובת (בזיכרון בלבד). מכאן יוצאים שלושה מספרים בלבד: לא אזור, לא זום, לא כתובת ולא מזהה.
(function () {
  const HOST = [["carto", /\.basemaps\.cartocdn\.com$/], ["esri", /\.arcgis\.com$/], ["osm", /^tile\.openstreetmap\.org$/]], MAX = 2000;
  const sum = { carto: 0, esri: 0, osm: 0 };
  const take = () => { for (const u in TILES) { const h = u.split("/")[2], k = HOST.find(x => x[1].test(h)); if (k) sum[k[0]] += TILES[u]; delete TILES[u]; } };
  Object.assign(TXT.he, { satStop: "צילום הלוויין לא זמין עד תחילת החודש הבא. בינתיים מוצגת מפת רחובות." });
  Object.assign(TXT.en, { satStop: "Satellite photos are unavailable until next month. Showing a street map for now." });
  let told = false;
  // low: מ-85% מהמכסה כל אריח של CARTO מכסה שטח פי ארבעה. off: מ-95% עוזבים את הספק, גם בלי לטעון מחדש
  function apply(v) {
    const off = Array.isArray(v?.off) ? v.off : []; let change = false;
    if (v?.low && !tilesLow) { tilesLow = true; change = mapSrc(LAYERS[curLayer || S.layer]?.k) === "carto" || typeof over === "object" && /cartocdn/.test(over?._url); } // גם שמות היישובים על הלוויין
    for (const [k, g] of [["carto", "CARTO_KEY"], ["esri", "ESRI_KEY"]]) if (off.includes(k) && globalThis[g]) { globalThis[g] = ""; change = true; }
    if (change) { if (!anyKey()) osmMode = true; setLayer(S.layer, false); }
    if (off.includes("esri") && S.layer === "sat" && !told) { told = true; note(t("satStop"), false, "explain"); }
  }
  async function send() {
    take();
    const n = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, Math.min(v, MAX)]));
    if (DEMO || !Object.values(n).some(Boolean)) return;
    for (const k in n) sum[k] -= n[k];
    const back = () => { for (const k in n) sum[k] += n[k]; }; // יישלח בפעם הבאה
    try { const r = await fetch("/api/tiles", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(n) }); if (r.ok) apply(await r.json()); else if (r.status >= 500 || r.status === 429) back(); }
    catch { back(); }
  }
  window.skyTiles = { send, apply, sum };
  setTimeout(send, 12000); setInterval(() => { if (!document.hidden) send(); }, 600000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) send(); });
})();
