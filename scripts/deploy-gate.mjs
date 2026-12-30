// שער לפני פריסה: wrangler מריץ את הקובץ הזה (build.command ב-wrangler.jsonc) לפני כל deploy,
// גם ב-Workers Builds אחרי מיזוג ל-main. בדיקה שנכשלת = קוד יציאה 1 = הגרסה החדשה לא עולה, והקודמת ממשיכה לרוץ.
// רץ בתוך הבנייה ולא שואל את GitHub, כדי שלא יהיה תלוי ב-token או בתזמון של ה-CI.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// wrangler dev מריץ בנייה בכל שינוי קובץ: שם לא בודקים. כל פקודה אחרת, גם לא מוכרת, נבדקת
if (process.env.WRANGLER_COMMAND === "dev") process.exit(0);
const env = { ...process.env };
delete env.NODE_TEST_CONTEXT; // בתוך node --test הריצה הפנימית הייתה מדווחת הצלחה תמיד
// בדיקה תקועה לא מחזיקה את הבנייה: אחרי 5 דקות זה כישלון
const r = spawnSync("npm", ["test"], { cwd: fileURLToPath(new URL("../", import.meta.url)), stdio: "inherit", env, timeout: 300000 });
if (r.status !== 0) console.error("✖ deploy stopped: tests failed. The version that is live now stays live.");
process.exit(r.status === 0 ? 0 : 1);
