// קוד יציאה של explorer (ממצא 35): שגיאת JavaScript או קריסה אינן "ממצא"
// שיוצא 0 בשקט. 2 = הכלי עצמו נכשל (אין ריצות / כולן קרסו), 1 = js-error
// או crash באחת הריצות, 0 = ממצאי UX אחרים בלבד (מדווחים בדוח, לא חוסמים:
// חלקם מגבלות אמולציה, וחסימה עליהם תלמד להתעלם מהכלי).
export function explorerExitCode(runs) {
  if (!runs?.length || runs.every(r => r.crashed)) return 2;
  const bad = runs.some(r => r.crashed ||
    r.finds?.some(f => f.kind === "js-error" || f.kind === "crash"));
  return bad ? 1 : 0;
}
