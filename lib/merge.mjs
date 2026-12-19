// איחוד דיווחי מקורות על אותו מטוס. עותק זהה ב-more.js (נטען עצל בלקוח, מחוץ לתקציב ה-shell);
// טסט משותף מריץ את שניהם על אותה מטריצה כדי שלא יסטו.
export function mergeReports(list) {
  list = (Array.isArray(list) ? list : []).filter(a => a && Number.isFinite(a.lat) && Number.isFinite(a.lon));
  if (!list.length) return {};
  const ky = la => 111.13292 - 0.55982 * Math.cos(2 * la * Math.PI / 180), kx = la => Math.max(5, 111.32 * Math.cos(la * Math.PI / 180));
  const dlon = (a, b) => ((a - b + 540) % 360) - 180;
  const at = a => {
    const age = Math.min(a.seen_pos || 0, 60), d = (a.gs || 0) * 1.852 / 3600 * age, r = (a.track ?? a.true_heading ?? 0) * Math.PI / 180;
    return [a.lat + Math.cos(r) * d / ky(a.lat), a.lon + Math.sin(r) * d / kx(a.lat)];
  };
  const dist = (a, b) => { const [la, lo] = at(a), [lb, lob] = at(b); return Math.hypot((la - lb) * ky(la), dlon(lo, lob) * kx(la)); };
  const score = a => list.filter(b => dist(a, b) <= 5).length;
  const rank = a => a.src === "opensky" ? 2.5 : ({ adsb_icao: 0, adsb_icao_nt: 1, adsb_other: 1, mlat: 3, mode_s: 3, tisb_icao: 4, tisb_other: 4 })[a.type] ?? 2; // mode_s: מיקום MLAT; opensky: ADS-B מצטבר
  const best = [...list].sort((x, y) => score(y) - score(x) || rank(x) - rank(y) || (x.seen_pos ?? 99) - (y.seen_pos ?? 99))[0];
  const out = { ...best };
  const rival = list.find(a => a !== best && score(a) === score(best) && rank(a) === rank(best) && dist(a, best) > 5
    && Math.abs((a.seen_pos ?? 99) - (best.seen_pos ?? 99)) <= 20 && (a.seen_pos ?? 99) <= 60);
  if (rival) out.disputed = 1; else delete out.disputed;
  for (const f of ["flight", "r", "t", "desc", "category", "gs", "track", "alt_baro", "dbFlags", "ownOp", "squawk", "emergency"])
    if (out[f] == null) {
      const donor = list.find(a => a[f] != null && a[f] !== "ground" && (a.seen_pos ?? 0) <= 60 && dist(a, best) <= 5);
      if (donor) out[f] = donor[f];
    }
  return out;
}
