// 2.55.10: פתיחה במקום חדש מסנכרנת מיקום מיד ובוודאות להתראות סגורות.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { upsert } from "../lib/pushhub.mjs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const more = readFileSync(new URL("../more.js", import.meta.url), "utf8");
const T0 = Date.UTC(2026, 11, 27, 9, 23), b64 = x => Buffer.from(x).toString("base64url"), TOKEN = "A".repeat(24);
function mem() { const m = new Map(), c = v => v === undefined ? v : structuredClone(v);
  return { map: m, get: async k => c(m.get(k)), put: async (k, v) => m.set(k, c(v)), delete: async k => m.delete(k),
    list: async ({ prefix = "" } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, c(v)])) }; }
const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
const p256dh = b64(await crypto.subtle.exportKey("raw", kp.publicKey));
const body = o => ({ sub: { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh, auth: b64(new Uint8Array(16)) } },
  token: TOKEN, alerts: ["over"], flights: [], lead: 3, near: 5, lang: "he", quiet: false, zone: "Asia/Jerusalem", ...o });
const subOf = s => [...s.map].find(([k]) => k.startsWith("sub:"))[1];

test("an older locAt sync arriving late does not overwrite the newer location", async () => {
  const s = mem();
  await upsert(s, body({ lat: 32.08, lon: 34.78, locAt: T0 }), T0);
  // סנכרון המיקום החדש (מקום חדש) מגיע קודם, ואז סנכרון ישן מה-boot מגיע באיחור
  await upsert(s, body({ lat: 31.77, lon: 35.21, locAt: T0 + 60000, acc: 20 }), T0 + 60000);
  await upsert(s, body({ lat: 32.08, lon: 34.78, locAt: T0, near: 10 }), T0 + 90000);
  const r = subOf(s);
  assert.equal(r.lat, 31.77); assert.equal(r.lon, 35.21); assert.equal(r.locAt, T0 + 60000); assert.equal(r.acc, 20);
  assert.equal(r.near, 10, "settings from the late sync still apply");
});

test("client syncs immediately on a real move and survives a fast close", () => {
  assert.match(app, /keepalive:true/, "/push/sub survives pagehide");
  assert.match(app, /movedKm\(prev,S\.me\)>\.5/, "locate detects a >0.5km move");
  assert.match(app, /pushSync\(mv,mv\)/, "a real move syncs now, no debounce");
  assert.match(app, /pushBusy/, "overlapping pushSend runs are prevented");
});

test("coarse GPS and sync state are shown, not swallowed", () => {
  assert.match(app, /gpsCoarse: "מיקום לא מדויק/);
  assert.match(app, /gpsCoarse: "Inaccurate location/);
  assert.match(app, /note\(t\("gpsCoarse"\)/);
  assert.match(more, /pushSynced: "המיקום סונכרן להתראות סגורות/);
  assert.match(more, /pushSynced: "Location synced for closed-app alerts/);
  assert.match(more, /pushLocStale: "המיקום האחרון ישן/);
  assert.match(more, /pushLocStale: "Your last location is old/);
});
