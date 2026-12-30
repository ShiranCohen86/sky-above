// סוגי מטוסים נוספים (סריקה 6, ממצא 39): נפוצים מעל ישראל וחסרו ב-ACINFO, ולכן מטוס בלי שדה category
// (MLAT/Mode-S) לא נחשב "גדול" או "מסוק". נטען בשרת (lib/alerts.mjs) ובאפליקציה מיד אחרי הטעינה הראשונה (ideas5.js).
(() => {
  const W = (en, n, e = 2) => ({ en, n, e, c: "wide" }), H = (en, n) => ({ en: en + " helicopter", n: "מסוק " + n, e: 2, c: "heli" }), G = (en, n) => ({ en, n, e: 4, c: "giant" }), P = (en, n) => ({ en, n, e: 2, c: "small", prop: 1 }), F = (en, n, e = 2) => ({ en, n, e, c: "fighter", mil: 1 });
  Object.assign(window.ACINFO, {
    B773: W("Boeing 777-300", "בואינג 777-300"), B778: W("Boeing 777-8", "בואינג 777-8"), B779: W("Boeing 777-9", "בואינג 777-9"),
    B762: W("Boeing 767-200", "בואינג 767-200"), B764: W("Boeing 767-400", "בואינג 767-400"),
    A306: W("Airbus A300-600", "איירבוס A300-600"), A310: W("Airbus A310", "איירבוס A310"),
    A342: W("Airbus A340-200", "איירבוס A340-200", 4), A345: W("Airbus A340-500", "איירבוס A340-500", 4),
    A337: G("Airbus Beluga XL", "איירבוס בלוגה XL"), IL76: W("Ilyushin Il-76", "איליושין Il-76", 4),
    B742: G("Boeing 747-200 Jumbo", "בואינג 747-200 ג'מבו"), B743: G("Boeing 747-300 Jumbo", "בואינג 747-300 ג'מבו"), A225: G("Antonov An-225 Mriya", "אנטונוב An-225 מריה"),
    BE20: P("Beechcraft King Air 200", "ביצ'קראפט קינג אייר 200"), B200: P("Beechcraft King Air 200", "ביצ'קראפט קינג אייר 200"), BE9L: P("Beechcraft King Air 90", "ביצ'קראפט קינג אייר 90"),
    BE30: P("Beechcraft King Air 300", "ביצ'קראפט קינג אייר 300"), B350: P("Beechcraft King Air 350", "ביצ'קראפט קינג אייר 350"), A119: H("Agusta A119", "A119"),
    F18H: F("F/A-18 Hornet", "F/A-18 הורנט"), F18S: F("F/A-18 Super Hornet", "F/A-18 סופר הורנט"), F5: F("Northrop F-5", "F-5"), F4: F("F-4 Phantom II", "F-4 פנטום (קורנס)"), A4: F("A-4 Skyhawk", "A-4 סקייהוק (עיט)", 1),
    A10: F("A-10 Thunderbolt II", "A-10 ת'אנדרבולט"), MG29: F("Mikoyan MiG-29", "מיג-29"), SU27: F("Sukhoi Su-27", "סוחוי Su-27"), GRIF: F("Saab JAS 39 Gripen", "סאאב גריפן", 1), TOR: F("Panavia Tornado", "פנאוויה טורנדו"), MIR2: F("Dassault Mirage 2000", "דאסו מיראז' 2000", 1),
    A139: H("AgustaWestland AW139", "AW139"), A109: H("AgustaWestland AW109", "AW109"), A169: H("Leonardo AW169", "AW169"),
    B407: H("Bell 407", "בל 407"), B412: H("Bell 412", "בל 412"), R22: H("Robinson R22", "רובינסון R22"), R66: H("Robinson R66", "רובינסון R66"),
    EC30: H("Airbus H130", "איירבוס H130"), EC20: H("Airbus H120", "איירבוס H120"), AS55: H("Airbus AS355 Twin Squirrel", "איירבוס AS355"),
    AS32: H("Airbus Super Puma", "סופר פומה"), H64: H("Boeing AH-64 Apache", "אפאצ'י AH-64"), H53: H("Sikorsky CH-53", "יסעור CH-53"), H53S: H("Sikorsky CH-53E", "CH-53E")
  });
})();
