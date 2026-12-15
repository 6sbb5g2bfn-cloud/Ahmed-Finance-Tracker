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

// Pick the text for the current language.
export const L = (en, ar) => (LANG === "ar" ? ar : en);

// Locale for dates: Arabic month names with Western digits (15 ديسمبر), or English.
export const dateLocale = () => (LANG === "ar" ? "ar-EG-u-nu-latn" : "en-GB");
