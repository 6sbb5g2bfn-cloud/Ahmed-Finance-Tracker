/* App language: English (default) or Arabic, chosen in Settings → Language.
   New screens carry both: L("Wealth", "الثروة").
   Screens written earlier in English are translated on screen in Arabic mode
   by the phrasebook (src/lib/phrasebook.js). */

let LANG = "en";

export const getLang = () => LANG;
export const isAr = () => LANG === "ar";

export function setLang(l) {
  LANG = l === "ar" ? "ar" : "en";
  if (typeof document !== "undefined") {
    document.documentElement.lang = LANG;
    document.documentElement.dir = LANG === "ar" ? "rtl" : "ltr";
  }
}

// The language the mic listens in, and its box is written in: Arabic, unless the account started in English.
let SPEECH = "ar";
export const speech = () => SPEECH;
export const setSpeech = (l) => { SPEECH = l === "en" ? "en" : "ar"; };

// Pick the text for the current language.
export const L = (en, ar) => (LANG === "ar" ? ar : en);

// Locale for dates: Arabic month names with Western digits (15 ديسمبر), or English.
export const dateLocale = () => (LANG === "ar" ? "ar-EG-u-nu-latn" : "en-GB");

// A count with its word: count(3, "payment", WORDS.payment) is "3 payments", or "3 دفعات".
// Arabic words come as [one, two, 3 to 10, 11 and more].
export const WORDS = {
  day: ["يوم", "يومين", "أيام", "يوم"], payment: ["دفعة واحدة", "دفعتين", "دفعات", "دفعة"], time: ["مرة", "مرتين", "مرات", "مرة"], step: ["خطوة", "خطوتين", "خطوات", "خطوة"],
  account: ["حساب واحد", "حسابين", "حسابات", "حساب"], empty: ["حساب فاضي", "حسابين فاضيين", "حسابات فاضية", "حساب فاضي"], thing: ["حاجة واحدة", "حاجتين", "حاجات", "حاجة"],
  receipt: ["إيصال واحد", "إيصالين", "إيصالات", "إيصال"], category: ["فئة واحدة", "فئتين", "فئات", "فئة"], plan: ["خطة واحدة", "خطتين", "خطط", "خطة"], kind: ["نوع واحد", "نوعين", "أنواع", "نوع"],
};
export const count = (n, en, ar) => L(`${n} ${n === 1 ? en : en.endsWith("y") && !/[aeiou]y$/.test(en) ? `${en.slice(0, -1)}ies` : `${en}s`}`, n === 1 ? ar[0] : n === 2 ? ar[1] : n >= 3 && n <= 10 ? `${n} ${ar[2]}` : `${n} ${ar[3]}`);
