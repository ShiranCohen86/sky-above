// MKT-33b: חיפוש יישוב לפי שם, בשתי השפות, מתוך רשימה שבטלפון
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { welcome } from "./welcome-live.mjs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
function run(lang = "he") {
  const net = [], sb = { console, S: { lang }, fetch: u => net.push(u) }; sb.window = sb; vm.createContext(sb); vm.runInContext(read("towns.js"), sb);
  return { T: sb.skyTowns, net };
}
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 94);

test("a town is found by its Hebrew name, in full and ktiv haser spelling, and lands in the right place", () => {
  const { T, net } = run();
  for (const [q, n, ll] of [["צפת", "צפת", [32.965, 35.496]], ["זכרון", "זיכרון יעקב", [32.571, 34.952]], ["קרית שמונה", "קריית שמונה", [33.207, 35.57]], ["פתח תקוה", "פתח תקווה", [32.087, 34.887]],
    ["חב\"ד", "כפר חב\"ד", [31.99, 34.85]], ["בנימינה גבעת", "בנימינה-גבעת עדה", [32.52, 34.95]], ["גוש חלב", "ג'ש (גוש חלב)", [33.02, 35.45]], ["  אילת ", "אילת", [29.558, 34.948]]]) {
    const r = T.find(q)[0]; assert.equal(r?.n, n, q); assert.ok(km(r.ll, ll) < 4, `${q}: ${r.ll}`);
  }
  assert.deepEqual(net, [], "the search never leaves the phone");
});
test("the same towns by English name, whatever the transliteration", () => {
  const { T } = run("en");
  for (const [q, he] of [["Rishon LeZion", "ראשון לציון"], ["kiryat shmona", "קריית שמונה"], ["PETAH TIKVA", "פתח תקווה"], ["akko", "עכו"], ["tzfat", "צפת"], ["Be'er Sheva", "באר שבע"], ["Kiryat Motzkin", "קריית מוצקין"], ["Zichron", "זיכרון יעקב"]])
    { const r = T.find(q)[0]; assert.ok(r, q); assert.ok(/^[\x20-\x7e]+$/.test(r.n), r.n); assert.equal(T.find(he)[0].ll.join(), r.ll.join(), q); }
});
test("exact name first, then the bigger town, and a short list", () => {
  const { T } = run();
  assert.equal(T.find("רמת").length, 6); assert.equal(T.find("רמת")[0].n, "רמת גן");
  assert.equal(T.find("לוד")[0].n, "לוד"); assert.equal(T.find("יבנה")[0].n, "יבנה");
  for (const q of ["", " ", "-", "קקקקק", "xyzxyz", "<>"]) assert.equal(T.find(q).length, 0, JSON.stringify(q));
});
test("names that belong to another town in the source do not send the user there", () => {
  const { T } = run();
  assert.ok(km(T.find("מתן")[0].ll, [32.158, 34.974]) < 3, "Matan, not Mishmeret");
  assert.ok(km(T.find("קציר")[0].ll, [32.49, 35.1]) < 3, "Katzir, not Tel Katzir");
});
test("every row is a name and a point in the region, with no duplicate names", () => {
  const { T } = run(), seen = new Set();
  assert.ok(T.all.length > 1100);
  for (const { he, en, ll } of T.all) { assert.ok(en[0]); assert.ok(ll[0] > 29.4 && ll[0] < 33.4 && ll[1] > 34.2 && ll[1] < 35.95, en[0]); if (he[0]) { assert.ok(!seen.has(he[0]), he[0]); seen.add(he[0]); } }
});
test("the ten cities of the old list are all in the search, near the same point", () => {
  const { T } = run(), app = read("app.js"), i = app.indexOf("const CITIES = "), list = vm.runInNewContext(app.slice(i + 15, app.indexOf("];", i) + 1));
  for (const [n, la, lo] of list) { const r = T.find(n.split(" · ")[0])[0]; assert.ok(r && km(r.ll, [la, lo]) < 5, n); }
});
test("on the first screen a found town sets the location and moves on, like the city list did", async () => {
  const w = welcome(); await w.start(); await w.tap("welcome-go");
  assert.equal(w.screen().step, 1); assert.ok(w.log.includes("towns"), "the search is loaded for this step");
  w.sb.welcomeTown([32.965, 35.496]); await w.settle();
  assert.deepEqual([...w.S.me], [32.965, 35.496]); assert.equal(w.screen().step, 2);
  assert.equal(w.sb.welcomeTown([29.5, 34.9]), false, "the field learns that nothing was set"); assert.deepEqual([...w.S.me], [32.965, 35.496], "a late tap after the step does not move the user");
});
test("offline: the town file is kept once used, and the sources page credits it", () => {
  assert.match(read("sw.js"), /"towns\.js"/); assert.match(read("sources.js"), /geonames\.org/);
});

// מסך קטן שמריץ את השדה עצמו: הקלדה, Enter, לחיצה, החלפת שפה
function field(lang = "he", pick) {
  let active = null; const ids = new Map(), docOn = [];
  const mk = tag => { const on = {}, e = { tag, children: [], dataset: {}, attrs: {}, value: "", hidden: false, _t: "",
    get textContent() { return e._t; }, set textContent(v) { e._t = v; e.children = []; }, setAttribute(k, v) { e.attrs[k] = v; }, append(...x) { e.children.push(...x); }, before() {}, after(b) { e.box = b; }, scrollIntoView() {},
    addEventListener: (t, fn) => { on[t] = fn; }, fire: (t, x = {}) => on[t]?.({ target: e, preventDefault() {}, ...x }), focus() { active = e; }, closest: s => s === tag ? e : null,
    querySelectorAll: s => { const r = [], go = n => n.children.forEach(c => { if (c.tag === s) r.push(c); go(c); }); go(e); return r; }, querySelector: s => e.querySelectorAll(s)[0] || null }; made.push(e); return e; };
  const made = [], sel = mk("select"); sel.id = "city"; ids.set("city", sel);
  const document = { createElement: mk, head: mk("head"), getElementById: id => made.find(e => e.id === id) || null, get activeElement() { return active; }, addEventListener: (t, fn) => docOn.push(fn) };
  const sb = { console, S: { lang }, document, setTimeout: f => f() }; sb.window = sb; vm.createContext(sb); vm.runInContext(read("towns.js"), sb);
  const got = []; sb.skyTowns.mount(sel, ll => { got.push([...ll].join()); return pick?.(); });
  const q = made.find(e => e.id === "city-q"), list = made.find(e => e.className === "town-list"), say = made.find(e => e.id === "city-say");
  return { made, got, q, list, say, sb, sel, active: () => active, type: v => { q.value = v; q.fire("input"); }, enter: () => q.fire("keydown", { key: "Enter" }), names: () => list.querySelectorAll("button").map(b => b.textContent),
    tap: i => list.fire("click", { target: list.querySelectorAll("button")[i] }), lang: l => { sb.S.lang = l; docOn.forEach(fn => fn({ target: { id: "lang" } })); } };
}
test("Enter sets a full name; a similar name only gets the focus, and the screen says it is a guess", () => {
  const f = field(); assert.equal(f.sel.hidden, true, "the field replaces the short list");
  f.type("צפת"); f.enter(); assert.deepEqual(f.got, ["32.965,35.496"]); assert.match(f.say.textContent, /המיקום נקבע: צפת/); assert.equal(f.active(), f.say);
  for (const q of ["רחו", "בית כ", "אלמוני", "רבידה", "שלוה1", "מצפה"]) { const g = field(); g.type(q); g.enter(); assert.deepEqual(g.got, [], q); if (g.names().length) assert.equal(g.active().textContent, g.names()[0], q); }
  const g = field(); g.type("ניצנה עוז"); assert.deepEqual(g.names(), []); assert.match(g.say.textContent, /לא מצאנו/);
  g.type("אלמה"); assert.ok(g.names().length); assert.match(g.say.textContent, /אולי התכוונת/); assert.ok(g.sel.box.children.indexOf(g.say) < g.sel.box.children.indexOf(g.list), "the sentence is above what it introduces");
});
test("names the source mixed up or left out lead to the right town, or to a guess that is marked as one", () => {
  const { T } = run();
  for (const [q, ll] of [["שילה", [32.05, 35.3]], ["עלמה", [33.05, 35.5]], ["רביד", [32.855, 35.465]], ["גת", [31.63, 34.795]], ["תומר", [32.02, 35.44]], ["רחוב", [32.45, 35.49]], ["בית אל", [31.94, 35.22]], ["קשת", [32.98, 35.81]], ["גלעד", [32.56, 35.08]], ["אליעד", [32.8, 35.73]], ["מגדל שמס", [33.27, 35.77]], ["קציר", [32.49, 35.1]]])
    { const r = T.find(q)[0]; assert.ok(r && km(r.ll, ll) < 3, `${q} -> ${r?.n}`); }
  const a = T.find("אלמה")[0]; assert.ok(!a || a.loose && !a.exact, "Alma spelled with alef is only a guess");
});
test("tapping a result sets it; when the step is already over, the screen does not say it was set", () => {
  const f = field(); f.type("רמת"); const n = f.names(); assert.equal(n.length, 6); f.tap(1); assert.equal(f.got.length, 1); assert.equal(f.q.value, n[1]); assert.deepEqual(f.names(), []);
  const late = field("he", () => false); late.type("רמת"); late.tap(0); assert.equal(late.say.textContent, "");
});
test("the results sit right after the field's line and disappear with it, so the next step of the first screen has none", () => {
  const f = field(); assert.ok(f.sel.box.children.includes(f.list), "placed after the field, where the rule below catches it");
  assert.match(f.sb.document.head.children[0].textContent, /\[hidden\]\+\.town-box\{display:none\}/);
});
test("changing the language clears what was left in the other one", () => {
  const by = x => x.made.find(e => e.className === "town-by").innerHTML;
  const f = field(); assert.match(by(f), /רשימת היישובים/); assert.match(by(f), /geonames\.org.*GeoNames.*licenses\/by\/4\.0/); f.type("צפת"); f.enter(); f.lang("en"); assert.match(by(f), /^Town list: .*GeoNames/); assert.equal(f.q.value + f.say.textContent, ""); f.type("safed"); assert.deepEqual(f.names(), ["Safed"]);
});
test("forty towns around the country, in both languages, are where they should be", () => {
  const { T } = run();
  for (const row of `ירושלים|Jerusalem|31.77|35.21;תל אביב|Tel Aviv|32.08|34.78;חיפה|Haifa|32.80|34.99;ראשון לציון|Rishon LeZion|31.97|34.79;אשדוד|Ashdod|31.80|34.65;נתניה|Netanya|32.33|34.86;באר שבע|Beersheba|31.25|34.79;בני ברק|Bnei Brak|32.08|34.83;חולון|Holon|32.01|34.78;רמת גן|Ramat Gan|32.08|34.81;רחובות|Rehovot|31.89|34.81;אשקלון|Ashkelon|31.67|34.57;בת ים|Bat Yam|32.02|34.75;בית שמש|Beit Shemesh|31.74|34.99;כפר סבא|Kfar Saba|32.18|34.91;הרצליה|Herzliya|32.16|34.84;חדרה|Hadera|32.44|34.91;מודיעין|Modiin|31.90|35.01;נצרת|Nazareth|32.70|35.30;לוד|Lod|31.95|34.89;רמלה|Ramla|31.93|34.87;רעננה|Raanana|32.18|34.87;גבעתיים|Givatayim|32.07|34.81;נהריה|Nahariya|33.00|35.09;עכו|Acre|32.93|35.08;אילת|Elat|29.56|34.95;כרמיאל|Karmiel|32.91|35.30;עפולה|Afula|32.61|35.29;טבריה|Tiberias|32.79|35.53;צפת|Safed|32.97|35.50;בית שאן|Beit Shean|32.50|35.50;דימונה|Dimona|31.07|35.03;ערד|Arad|31.26|35.21;ירוחם|Yeruham|30.99|34.93;מצפה רמון|Mitzpe Ramon|30.61|34.80;שדרות|Sderot|31.52|34.60;טירת כרמל|Tirat Carmel|32.76|34.97;שפרעם|Shefa-Amr|32.81|35.17;אום אל-פחם|Umm el Fahm|32.52|35.15;קריית שמונה|Kiryat Shmona|33.21|35.57;בית דגן|Beit Dagan|32.00|34.83;בית שמש|Bet Shemesh|31.74|34.99;קצרין|Katzrin|32.99|35.69;מטולה|Metula|33.28|35.58`.split(";")) {
    const [he, en, la, lo] = row.split("|"); for (const q of [he, en]) { const r = T.find(q)[0]; assert.ok(r && km(r.ll, [+la, +lo]) < 4, `${q} -> ${r?.n} ${r?.ll}`); }
  }
});
test("two places with one name: Enter does not choose between them, and the list tells them apart", () => {
  const f = field(); f.type("טיבה"); f.enter(); assert.deepEqual(f.got, []); assert.ok(f.names().length > 1);
  const e = field("en"); e.type("Rafat"); e.enter(); assert.deepEqual(e.got, []); assert.deepEqual(e.names().slice(0, 2).sort(), ["Rafat (north)", "Rafat (south)"]);
  for (const lang of ["he", "en"]) { const { T } = run(lang), seen = new Map(); for (const t of T.all) for (const r of T.find(lang === "en" ? t.en[0] : t.he[0] || t.en[0])) { const p = r.ll.join(); assert.equal(seen.get(r.n) ?? p, p, r.n); seen.set(r.n, p); } }
});
test("the settings get the search when they open, also when they are the first thing opened", () => {
  const more = read("more.js"), a = more.indexOf("function townSearch()"), b = more.indexOf("var welcomeMsg =", a); assert.ok(a > 0 && b > a);
  for (const first of ["#settings", "#home"]) {
    const on = {}, asked = [], sb = { moreOnce: true, location: { hash: first }, addEventListener: (t, fn) => { on[t] = fn; }, loadJs: async f => { asked.push(f); } }; vm.runInNewContext(more.slice(a, b), sb);
    assert.deepEqual(asked, first === "#settings" ? ["towns.js"] : []); sb.location.hash = "#settings"; on.hashchange(); assert.equal(asked.at(-1), "towns.js");
  }
});
