// קוד יציאה של user-sim (ממצא 13): ממצא אמיתי לא יוצא 0 בשקט.
// 2 = הכלי עצמו נכשל (אין הרצות, או כל ההרצות קרסו).
// 1 = קריסה בהרצה, שגיאת JavaScript, או צעד שנכשל (fail).
// 0 = אין fail/שגיאה/קריסה. warn, בעיות תצוגה ו"לא נבדק" מדווחים בדוח
// אבל לא משנים קוד יציאה: חלקם מגבלות ידועות של האמולציה/המכשיר,
// והפיכתם לכשל קבוע תהפוך כל הרצה לאדומה ותלמד להתעלם ממנה.
export function simExitCode(runs) {
  if (!runs?.length || runs.every(r => r.crashed)) return 2;
  const bad = runs.some(r => r.crashed || r.errors?.length ||
    r.steps?.some(s => s.status === "fail") ||
    (r.device === "phone-390" && r.steps?.some(s => s.issues?.some(i => /overflow|small-target/.test(i.kind || i)))));
  return bad ? 1 : 0;
}
