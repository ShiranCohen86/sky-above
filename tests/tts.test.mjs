// 2.34.1: קול מגדל אמיתי — שרת Azure (POST /api/tts, 501 בלי secret, SSML
// בטוח, מטמון, rate-limit) ולקוח voice.js (משפט-משפט, עיבוד רדיו, קשש בין
// משפטים, fallback מיידי לקול מכשיר, עצירה בטיפול, SOS נקי).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { handleApi } from "../lib/api.mjs";
import { ssml, xmlEsc, clearTtsCache } from "../lib/tts.mjs";

const read = f => readFile(new URL("../" + f, import.meta.url), "utf8");
const [app, voiceJs] = await Promise.all(["app.js", "voice.js"].map(read));
const ORIGIN = "https://sky-above.shiranc86.workers.dev";
const ENV = { AZURE_SPEECH_KEY: "dummy-test-key", AZURE_SPEECH_REGION: "westeurope" };
const ttsReq = (body, ip = "10.9.0.1", origin = ORIGIN) => new Request(ORIGIN + "/api/tts", {
  method: "POST", headers: { "cf-connecting-ip": ip, origin, "Content-Type": "application/json" },
  body: typeof body === "string" ? body : JSON.stringify(body) });
const audioRes = (bytes = [0x49, 0x44, 0x33, 1, 2, 3], status = 200) /* ID3 */ => ({ ok: status < 300, status,
  arrayBuffer: async () => new Uint8Array(bytes).buffer });

test("tts 501 honest without key/region, 403 foreign origin, 405 GET, 400 bad input", async () => {
  clearTtsCache();
  const f = async () => { throw new Error("upstream must not be called"); };
  for (const env of [{}, { AZURE_SPEECH_KEY: "k" }, { AZURE_SPEECH_REGION: "westeurope" },
    { AZURE_SPEECH_KEY: "k", AZURE_SPEECH_REGION: "bad region!" }]) {
    const r = await handleApi(ttsReq({ text: "שלום", lang: "he" }), env, { cache: null, fetcher: f });
    assert.equal(r.status, 501, JSON.stringify(env));
    assert.match((await r.json()).error, /not configured/);
  }
  assert.equal((await handleApi(ttsReq({ text: "x", lang: "he" }, "10.9.0.2", "https://evil.example"),
    ENV, { cache: null, fetcher: f })).status, 403, "foreign origin cannot burn quota");
  const get = new Request(ORIGIN + "/api/tts", { headers: { origin: ORIGIN } });
  assert.equal((await handleApi(get, ENV, { cache: null, fetcher: f })).status, 405);
  for (const body of [{ text: "", lang: "he" }, { text: "x".repeat(121), lang: "he" },
    { text: "שלום", lang: "de" }, { text: "שלום", lang: "constructor" },
    { text: "שלום", lang: "toString" }, { lang: "he" }, "not json"]) {
    const r = await handleApi(ttsReq(body, "10.9.0.3"), ENV, { cache: null, fetcher: f });
    assert.equal(r.status, 400, JSON.stringify(body).slice(0, 40));
  }
});

test("tts SSML escape + male voices he/en, Azure endpoint/headers/format", async () => {
  assert.equal(xmlEsc(`<a href="x">&'</a>`), "&lt;a href=&quot;x&quot;&gt;&amp;&apos;&lt;/a&gt;");
  assert.match(ssml("שלום <script>", "he"), /he-IL-AvriNeural/);
  assert.match(ssml("שלום <script>", "he"), /שלום &lt;script&gt;/);
  assert.doesNotMatch(ssml("שלום <script>", "he"), /<script>/, "no SSML injection");
  assert.match(ssml("Hello", "en"), /en-US-ChristopherNeural/);
  clearTtsCache();
  const calls = [];
  const fetcher = async (url, opt) => { calls.push({ url, opt }); return audioRes([0x49,0x44,0x33,9,8,7]); };
  const r = await handleApi(ttsReq({ text: "El Al, טיסה 5 1 7.", lang: "he" }, "10.9.1.1"),
    ENV, { cache: null, fetcher });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("Content-Type"), "audio/mpeg");
  assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [0x49, 0x44, 0x33, 9, 8, 7]);
  assert.equal(calls[0].url, "https://westeurope.tts.speech.microsoft.com/cognitiveservices/v1");
  assert.equal(calls[0].opt.headers["Ocp-Apim-Subscription-Key"], "dummy-test-key");
  assert.equal(calls[0].opt.headers["Content-Type"], "application/ssml+xml");
  assert.equal(calls[0].opt.headers["X-Microsoft-OutputFormat"], "audio-24khz-48kbitrate-mono-mp3");
  assert.ok(calls[0].opt.headers["User-Agent"], "User-Agent required by Azure");
  assert.match(calls[0].opt.body, /he-IL-AvriNeural/);
});

test("tts cache by text+lang: repeat served without upstream, lang separates", async () => {
  clearTtsCache();
  let n = 0;
  const fetcher = async () => audioRes([0x49,0x44,0x33,++n]);
  const store = new Map();
  const cache = { match: async k => store.get(k) && new Response(store.get(k).slice(0)),
    put: async (k, r) => store.set(k, await r.arrayBuffer()) };
  const a = await handleApi(ttsReq({ text: "הכרזת מגדל פיקוח.", lang: "he" }, "10.9.2.1"), ENV, { cache, fetcher });
  assert.equal(a.headers.get("X-TTS-Cache"), "miss");
  const b = await handleApi(ttsReq({ text: "הכרזת מגדל פיקוח.", lang: "he" }, "10.9.2.2"), ENV, { cache, fetcher });
  assert.equal(b.headers.get("X-TTS-Cache"), "hit", "same sentence, another user: cache");
  assert.equal(n, 1, "upstream called once");
  clearTtsCache(); // isolate חדש: Cache API עדיין פוגע
  const c = await handleApi(ttsReq({ text: "הכרזת מגדל פיקוח.", lang: "he" }, "10.9.2.3"), ENV, { cache, fetcher });
  assert.equal(c.headers.get("X-TTS-Cache"), "hit");
  assert.equal(n, 1);
  const d = await handleApi(ttsReq({ text: "הכרזת מגדל פיקוח.", lang: "en" }, "10.9.2.4"), ENV, { cache, fetcher });
  assert.equal(d.headers.get("X-TTS-Cache"), "miss", "lang is part of the cache key");
  assert.equal(n, 2);
});

test("tts upstream failure is honest: 429 stays 429, 500/throw/empty -> 502", async () => {
  clearTtsCache();
  const run = (fetcher, ip) => handleApi(ttsReq({ text: "משפט " + ip.replace(/\./g, " "), lang: "he" }, ip), ENV, { cache: null, fetcher });
  assert.equal((await run(async () => audioRes([], 429), "10.9.3.1")).status, 429);
  assert.equal((await run(async () => audioRes([], 500), "10.9.3.2")).status, 502);
  assert.equal((await run(async () => { throw new Error("net"); }, "10.9.3.3")).status, 502);
  assert.equal((await run(async () => audioRes([]), "10.9.3.4")).status, 502, "empty audio is not success");
});

// ---------- לקוח: app.js voice segment + voice.js באותו context ----------
function sandbox({ style = "tower", fetchImpl, actxState = "running", noSpeech = false } = {}) {
  const rec = { osc: [], sources: [], filters: [], compressors: 0, spoken: [], cancels: 0,
    timers: new Map(), now: 1000000, fetches: [], lazy: [] };
  let timerId = 0;
  const actx = {
    currentTime: 10, destination: {}, state: actxState, sampleRate: 8000,
    resume: () => actxState === "running" ? Promise.resolve() : new Promise(() => {}),
    createOscillator() { const o = { frequency: {}, type: "", stops: [], connect: x => x, start() {}, stop(t) { this.stops.push(t); } }; rec.osc.push(o); return o; },
    createGain() { return { gain: { value: 0, setValueAtTime(v) { this.value = v; },
      exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect: x => x }; },
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource() { const o = { buffer: null, loop: false, stops: [], connect: x => x,
      start() { this.started = true; }, stop(t) { this.stops.push(t); if (this.onended) this.onended(); } };
      rec.sources.push(o); return o; },
    createBiquadFilter() { const f = { type: "", frequency: {}, Q: {}, connect: x => x }; rec.filters.push(f); return f; },
    createDynamicsCompressor() { rec.compressors++; return { threshold: {}, ratio: {}, connect: x => x }; },
    decodeAudioData: async buf => ({ duration: 1, id: new Uint8Array(buf)[0] })
  };
  const speechSynthesis = { speaking: false, pending: false, paused: false,
    getVoices: () => [{ name: "Microsoft Asaf", lang: "he-IL" }],
    addEventListener: () => {},
    speak: u => { rec.spoken.push(u); speechSynthesis.speaking = true; u.onstart && u.onstart(); },
    cancel: () => { rec.cancels++; speechSynthesis.speaking = false; }, resume: () => {} };
  const sb = {
    S: { sound: true, voice: true, lang: "he", voiceStyle: style }, actx, speechSynthesis,
    window: noSpeech ? {} : { speechSynthesis }, document: { hidden: false, getElementById: () => null },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    addEventListener: () => {}, note: () => {},
    setTimeout: (fn, ms) => { const id = ++timerId; rec.timers.set(id, { fn, ms }); return id; },
    clearTimeout: id => rec.timers.delete(id),
    Date: { now: () => rec.now }, API_URL: "/api", AbortController,
    AudioContext: class { constructor() { return actx; } },
    fetch: (url, opt) => { rec.fetches.push({ url, body: JSON.parse(opt.body), signal: opt.signal }); return fetchImpl(url, opt, rec); },
    loadJs: f => { rec.lazy.push(f); if (f === "voice.js" && rec.registerOnLoad) sb.window.__skyTowerSay = rec.towerSayFn; return Promise.resolve(); },
    t: (k, v = {}) => k, airline: () => "", typeName: () => "מטוס", lookLine: () => "", OVER_KM: 3,
    EXTRA: new Map(), mins: () => "2 דקות"
  };
  const seg = (from, to) => app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
  const code = seg("var VOICE_LANG_NAMES", "function applyLang") + seg("const beepNodes", "// הקראה קולית") + seg("function sayText(", "// soon") +
    seg("function spokenAlert(", 'if ("speechSynthesis" in window) try') +
    seg('if ("speechSynthesis" in window) try', "function speak(") +
    seg("function speak(", "const canNotify") +
    "\n({ sayText, speak, stopAlertSound, towerSample });";
  const ctx = vm.createContext(sb);
  const api = vm.runInContext(code, ctx);
  vm.runInContext(voiceJs, ctx); // כמו loadJs("voice.js") אחרי app.js
  rec.towerSayFn = sb.window.__skyTowerSay;
  if (noSpeech) sb.speechSynthesis = undefined;
  const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r)); };
  const fireSmall = () => { // רק טיימרים קצרים (קשש/המתנה), לא watchdog/safety ארוכים
    for (const [id, t] of [...rec.timers].sort((a, b) => a[1].ms - b[1].ms))
      if (t.ms <= 350) { rec.timers.delete(id); t.fn(); } };
  const fireMs = ms => { for (const [id, t] of [...rec.timers]) if (t.ms === ms) { rec.timers.delete(id); t.fn(); } };
  const played = () => rec.sources.filter(s => s.buffer && s.buffer.id != null);
  const clicks = () => rec.sources.filter(s => s.loop).length; // רעש קשש/רחש
  return { rec, flush, fireSmall, fireMs, played, clicks, S: sb.S, window: sb.window, ...api };
}
const okFetch = async (url, opt, rec) => ({ ok: true, status: 200,
  arrayBuffer: async () => new Uint8Array([rec.fetches.length]).buffer });

test("client tower server: sentence by sentence, radio processing, squelch between, prefetch", async () => {
  const s = sandbox({ fetchImpl: okFetch });
  s.sayText("משפט ראשון. משפט שני. משפט שלישי", true);
  s.fireSmall(); await s.flush();
  assert.deepEqual(s.rec.fetches.map(f => f.body.text), ["משפט ראשון.", "משפט שני."],
    "one request per sentence, next prefetched while current plays");
  assert.ok(s.rec.fetches.every(f => f.url === "/api/tts" && f.body.lang === "he"));
  assert.equal(s.played().length, 1, "first sentence playing");
  assert.ok(s.rec.filters.some(f => f.type === "highpass" && f.frequency.value === 300));
  assert.ok(s.rec.filters.some(f => f.type === "lowpass" && f.frequency.value === 3400));
  assert.equal(s.rec.compressors, 1);
  assert.equal(s.rec.spoken.length, 0, "no device voice when server works");
  const clicksBefore = s.clicks();
  s.played()[0].onended(); await s.flush(); // סוף משפט -> קשש -> המתנה -> הבא
  assert.ok(s.clicks() > clicksBefore, "squelch between sentences");
  s.fireSmall(); await s.flush();
  assert.equal(s.played().length, 2, "second sentence plays after squelch");
  assert.equal(s.rec.fetches.length, 3, "third prefetched");
  s.played()[1].onended(); await s.flush(); s.fireSmall(); await s.flush();
  assert.equal(s.played().length, 3);
  const beforeEnd = s.clicks();
  s.played()[2].onended(); await s.flush();
  assert.ok(s.clicks() > beforeEnd, "trailing squelch at the end");
});

test("client 501 fallback: device voice, same sentence split + squelch, cooldown", async () => {
  const s = sandbox({ fetchImpl: async () => ({ ok: false, status: 501 }) });
  s.sayText("משפט ראשון. משפט שני", true);
  s.fireSmall(); await s.flush();
  assert.equal(s.rec.fetches.length, 1);
  assert.deepEqual(s.rec.spoken.map(u => u.text), ["משפט ראשון."], "fallback speaks first sentence");
  assert.equal(s.rec.spoken[0].pitch, .85);
  const clicksBefore = s.clicks();
  s.rec.spoken[0].onend(); s.fireSmall();
  assert.ok(s.clicks() > clicksBefore, "squelch between device sentences too");
  assert.deepEqual(s.rec.spoken.map(u => u.text), ["משפט ראשון.", "משפט שני"]);
  s.rec.spoken[1].onend();
  s.sayText("עוד הכרזה", true); s.fireSmall(); await s.flush();
  assert.equal(s.rec.fetches.length, 1, "501 cooldown: no repeated server tries");
  assert.equal(s.rec.spoken.at(-1).text, "עוד הכרזה", "still speaks from device");
});

test("client mid-announcement failure: remaining sentences from device, no repeat", async () => {
  let n = 0;
  const s = sandbox({ fetchImpl: async () => ++n === 1
    ? { ok: true, status: 200, arrayBuffer: async () => new Uint8Array([1]).buffer }
    : { ok: false, status: 500 } });
  s.sayText("ראשון מהשרת. שני מהמכשיר", true);
  s.fireSmall(); await s.flush();
  assert.equal(s.played().length, 1);
  s.played()[0].onended(); await s.flush(); s.fireSmall(); await s.flush();
  assert.deepEqual(s.rec.spoken.map(u => u.text), ["שני מהמכשיר"],
    "only the failed sentence falls back, first is not repeated");
});

test("client handling stops server audio at once; style switch and SOS preempt it", async () => {
  const s = sandbox({ fetchImpl: okFetch });
  s.sayText("משפט ראשון. משפט שני", true);
  s.fireSmall(); await s.flush();
  assert.equal(s.played().length, 1);
  s.stopAlertSound();
  assert.ok(s.played()[0].stops.length >= 1, "server source stopped immediately on handling");
  await s.flush(); s.fireSmall(); await s.flush();
  assert.equal(s.played().length, 1, "nothing plays after handling");
  assert.equal(s.rec.spoken.length, 0);
  // מעבר סגנון בזמן ניגון שרת: האחרון מנצח, רגיל מדבר
  const s2 = sandbox({ fetchImpl: okFetch });
  s2.sayText("משפט ראשון. משפט שני", true);
  s2.fireSmall(); await s2.flush();
  s2.S.voiceStyle = "normal"; s2.sayText("דוגמה רגילה", true);
  assert.ok(s2.played()[0].stops.length >= 1, "server audio stopped on style switch");
  assert.equal(s2.rec.spoken.at(-1).text, "דוגמה רגילה");
  assert.equal(s2.rec.spoken.at(-1).pitch, 1, "normal always speaks");
  // SOS נקי עוקף ניגון שרת
  const s3 = sandbox({ fetchImpl: okFetch });
  s3.sayText("משפט ראשון. משפט שני", true);
  s3.fireSmall(); await s3.flush();
  s3.sayText("שימו לב, מטוס במצוקה", false, true); s3.fireSmall();
  assert.ok(s3.played()[0].stops.length >= 1, "SOS stops server audio");
  const sos = s3.rec.spoken.at(-1);
  assert.equal(sos.pitch, 1); assert.equal(sos.rate, .98, "SOS clean, no radio processing");
});

test("client suspended AudioContext and normal style: device voice, no fetch for normal", async () => {
  const s = sandbox({ fetchImpl: okFetch, actxState: "suspended" });
  s.sayText("משפט ראשון. משפט שני", true);
  s.fireSmall(); await s.flush(); s.fireSmall(); await s.flush(); // resume timeout -> fallback
  assert.equal(s.played().length, 0, "suspended context never plays silently");
  assert.deepEqual(s.rec.spoken.map(u => u.text), ["משפט ראשון."], "device fallback instead");
  const n = sandbox({ style: "normal", fetchImpl: okFetch });
  n.sayText("הכרזה רגילה. עוד משפט", true);
  assert.equal(n.rec.fetches.length, 0, "normal style never calls the server");
  assert.deepEqual(n.rec.spoken.map(u => u.text), ["הכרזה רגילה. עוד משפט"], "normal: one utterance, as before");
});

// סריקה 6, 57: משפט של 120 תווים בצורת הכרזה (voiceSay), שונה לפי n
const ann = (ch, n) => { const a = ch.repeat(48), tail = `, ${n} km away, altitude 5 metres`, head = `${a}, to the `; return head + ch.repeat(120 - head.length - tail.length) + tail; };
test("tts char budgets: sentence cap, IP/global per-minute and per-day chars", async () => {
  const fetcher = async () => audioRes([0x49,0x44,0x33,1]);
  const hi = { ipMinReq: 999, globalMinReq: 999, ipMinChars: 99999, globalMinChars: 99999,
    ipDayChars: 99999, globalDayChars: 99999 };
  const run = (text, ip, now, limits) => handleApi(ttsReq({ text, lang: "he" }, ip), ENV,
    { cache: null, fetcher, now, limits: { ...hi, ...limits } });
  const t0 = Date.now() - 7200e3, long = n => ann("א", n); // 120 תווים, שונים למטמון
  clearTtsCache();
  assert.equal((await run(long(1), "10.9.5.1", t0, {})).status, 200, "120 chars allowed");
  clearTtsCache(); // IP/דקה: 700 תווים
  for (let i = 0; i < 5; i++) assert.equal((await run(long(i), "10.9.5.2", t0, { ipMinChars: 700 })).status, 200);
  assert.equal((await run(long(9), "10.9.5.2", t0, { ipMinChars: 700 })).status, 429, "IP chars/min");
  clearTtsCache(); // גלובלי/דקה
  for (let i = 0; i < 5; i++) assert.equal((await run(long(i), "10.9.5." + (10 + i), t0, { globalMinChars: 700 })).status, 200);
  assert.equal((await run(long(9), "10.9.5.99", t0, { globalMinChars: 700 })).status, 429, "global chars/min");
  clearTtsCache(); // IP/יום: גם אחרי חלונות דקה חדשים
  for (let i = 0; i < 2; i++) assert.equal((await run(long(i), "10.9.6.1", t0 + i * 61000, { ipDayChars: 250 })).status, 200);
  assert.equal((await run(long(9), "10.9.6.1", t0 + 122000, { ipDayChars: 250 })).status, 429, "IP chars/day");
  clearTtsCache(); // גלובלי/יום
  for (let i = 0; i < 2; i++) assert.equal((await run(long(i), "10.9.6." + (10 + i), t0 + i * 61000, { globalDayChars: 250 })).status, 200);
  assert.equal((await run(long(9), "10.9.6.99", t0 + 122000, { globalDayChars: 250 })).status, 429, "global chars/day");
});

test("tts budgets atomic: a rejected request burns no other budget", async () => {
  clearTtsCache();
  const fetcher = async () => audioRes([0x49,0x44,0x33,1]);
  const hi = { ipMinReq: 999, globalMinReq: 999, ipMinChars: 250, globalMinChars: 99999,
    ipDayChars: 99999, globalDayChars: 200 };
  const run = (text, now) => handleApi(ttsReq({ text, lang: "he" }, "10.9.8.1"), ENV,
    { cache: null, fetcher, now, limits: hi });
  const t0 = Date.now() - 3600e3, long = n => ann("ב", n);
  assert.equal((await run(long(1), t0)).status, 200);
  assert.equal((await run(long(2), t0)).status, 429, "global day cap rejects");
  // אם הדחייה הייתה שורפת ipMinChars (240), משפט של 20 היה נדחה על 250
  assert.equal((await run("ג".repeat(20), t0)).status, 200, "rejection spent nothing");
});

test("tts global budgets survive IP-key flooding past the eviction cap", async () => {
  clearTtsCache();
  const fetcher = async () => audioRes([0x49,0x44,0x33,1]);
  const hi = { ipMinReq: 999, globalMinReq: 999999, ipMinChars: 99999, globalMinChars: 999999,
    ipDayChars: 99999, globalDayChars: 999999 };
  const t0 = Date.now() - 3600e3;
  const run = (text, ip, limits) => handleApi(ttsReq({ text, lang: "he" }, ip), ENV,
    { cache: null, fetcher, now: t0, limits });
  // 1800 כתובות × 3 מפתחות IP = מעל תקרה 5000: פינוי רץ, גלובלי לא נמחק
  for (let i = 0; i < 1800; i++)
    assert.equal((await run("ד" + i, "10.9." + (i >> 8) + "." + (i & 255), hi)).status, 200);
  // התקרה הגלובלית ליום כבר עברה מזמן מההצפה; אם gd פונה ואופס, זה היה 200
  const r = await run(ann("ה", 0), "10.9.250.1", { ...hi, globalDayChars: 1000 });
  assert.equal(r.status, 429, "global day budget not reset by eviction");
});

test("tts streaming body cap: oversized body without content-length is 400", async () => {
  clearTtsCache();
  const stream = new ReadableStream({ start(c) {
    c.enqueue(new TextEncoder().encode(JSON.stringify({ text: "א".repeat(5000), lang: "he" }))); c.close(); } });
  const req = new Request(ORIGIN + "/api/tts", { method: "POST", duplex: "half",
    headers: { "cf-connecting-ip": "10.9.7.1", origin: ORIGIN, "Content-Type": "application/json" },
    body: stream });
  const r = await handleApi(req, ENV, { cache: null, fetcher: async () => audioRes([0x49,0x44,0x33,1]) });
  assert.equal(r.status, 400);
});

test("client hung body/decode: timeout falls back to device, queue released", async () => {
  const s = sandbox({ fetchImpl: async () => ({ ok: true, status: 200,
    arrayBuffer: () => new Promise(() => {}) }) }); // גוף תקוע לנצח
  s.sayText("משפט ראשון. משפט שני", true);
  s.fireSmall(); await s.flush();
  assert.equal(s.rec.spoken.length, 0, "still waiting on hung body");
  s.fireMs(3000); await s.flush(); // timeout כולל גוף/decode
  assert.deepEqual(s.rec.spoken.map(u => u.text), ["משפט ראשון."], "fallback after timeout, queue not stuck");
});

test("client without speechSynthesis: tower still plays from server", async () => {
  const s = sandbox({ fetchImpl: okFetch, noSpeech: true });
  s.sayText("משפט ראשון. משפט שני", true);
  s.fireSmall(); await s.flush();
  assert.equal(s.played().length, 1, "server voice without device TTS");
  assert.equal(s.rec.spoken.length, 0);
  const s2 = sandbox({ fetchImpl: async () => ({ ok: false, status: 501 }), noSpeech: true });
  s2.sayText("משפט ראשון", true);
  s2.fireSmall(); await s2.flush(); // כשל שרת בלי מכשיר: מסיים, לא נתקע ולא זורק
  assert.equal(s2.played().length, 0);
});

test("client first sample preloads voice.js so it speaks from server", async () => {
  const s = sandbox({ fetchImpl: okFetch });
  s.window.__skyTowerSay = undefined; // voice.js עוד לא נטען
  s.rec.registerOnLoad = true;
  s.towerSample();
  await s.flush(); s.fireSmall(); await s.flush();
  assert.ok(s.rec.lazy.includes("voice.js"), "preloaded before sample");
  assert.match(app, /voice-style"\)\.addEventListener\("change"[^}]*towerSample\(\)/, "style switch preloads via sample");
  assert.match(app, /id === "voice" && S\.voice\) towerSample\(\)/, "voice-on preloads via sample");
  assert.ok(s.rec.fetches.length >= 1, "first sample already from server");
  assert.equal(s.rec.spoken.length, 0, "not device voice");
});

// אחרון: חלון זמן עתידי כדי לא לזהם את שאר הטסטים באותו תהליך
test("tts rate limit: 12/min per IP, 18/min global, cache hits exempt", async () => {
  clearTtsCache();
  const now = Date.now() + 3600e3;
  let n = 0;
  const fetcher = async () => audioRes([0x49,0x44,0x33,++n % 250]);
  const run = (text, ip) => handleApi(ttsReq({ text, lang: "he" }, ip), ENV, { cache: null, fetcher, now });
  for (let i = 0; i < 12; i++) assert.equal((await run("משפט " + i, "10.9.9.1")).status, 200);
  assert.equal((await run("משפט נוסף", "10.9.9.1")).status, 429, "per-IP limit");
  for (let i = 0; i < 6; i++) assert.equal((await run("אחר " + i, "10.9.9.2")).status, 200);
  assert.equal((await run("אחר נוסף", "10.9.9.3")).status, 429, "global limit protects Azure F0 quota");
  assert.equal((await run("משפט 0", "10.9.9.1")).status, 200, "cache hit does not count");
});

test("tts cache hits still rate-limited; non-MP3 upstream rejected, not cached", async () => {
  clearTtsCache();
  let calls = 0;
  const f = async () => { calls++; return audioRes(); };
  for (let i = 0; i < 60; i++)
    assert.equal((await handleApi(ttsReq({ text: "שלום", lang: "he" }, "10.9.77.1"), ENV, { cache: null, fetcher: f })).status, 200);
  assert.equal(calls, 1, "cache served repeats");
  assert.equal((await handleApi(ttsReq({ text: "שלום", lang: "he" }, "10.9.77.1"), ENV, { cache: null, fetcher: f })).status, 429, "61st cache hit capped");
  clearTtsCache();
  const bad = async () => audioRes([60, 104, 116, 109, 108, 62]); // <html>
  assert.equal((await handleApi(ttsReq({ text: "אחר", lang: "he" }, "10.9.77.2"), ENV, { cache: null, fetcher: bad })).status, 502);
  assert.equal((await handleApi(ttsReq({ text: "אחר", lang: "he" }, "10.9.77.2"), ENV, { cache: null, fetcher: f })).status, 200, "bad body was not cached");
});
