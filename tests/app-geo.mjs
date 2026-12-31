// הנוסחאות האמיתיות של המרחק מתוך app.js, לבדיקות שמריצות קובץ ideas לבדו
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const line = s => { const i = app.indexOf(s); if (i < 0) throw new Error("not in app.js: " + s); return app.slice(i, app.indexOf("\n", i)); };
export const GEO = new Function(["const kyAt = ", "const kxAt = ", "const dlon = ", "function distKm("].map(line).join("\n") + "\nreturn { kyAt, kxAt, dlon, distKm };")();
