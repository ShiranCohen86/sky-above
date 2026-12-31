// כתובת הקשר שהשרת מוסר למקורות הנתונים (User-Agent) ולשירותי הפוש (VAPID sub).
// עמוד הפרטיות באתר: פתוח לכל אחד, ויש בו כתובת לפניות.
import { OFFICIAL_ORIGINS } from "./cors.mjs";
export const CONTACT = OFFICIAL_ORIGINS[0] + "/privacy.html";
export const UA = `SkyAbove/1.0 (+${CONTACT})`;
