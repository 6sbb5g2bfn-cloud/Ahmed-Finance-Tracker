import { L } from "./i18n";
import { potsOn } from "./pots";
import { isEmergencyConfigured } from "./emergency";

/* The menu's few places. Pages about the same thing live in one of them and sit side by side as
   tabs on top; Activity and Pots have the bar at the bottom. `look` and `seal` are how the card is
   printed. A page you have nothing in yet isn't a tab: the menu's search still finds it. */
export function placesOf(state) {
  const has = (list) => (list || []).length > 0;
  return [
    { id: "money", name: L("My money", "فلوسي"), look: "teal", seal: "moire", about: L("Accounts, investing, assets, rates", "الحسابات، الاستثمار، الأصول، سعر الصرف"), tabs: [
      ["wealth", L("Net worth", "صافي الثروة")], ["accounts", L("Accounts", "الحسابات")], ["investments", L("Investing", "الاستثمار")], ["assets", L("Assets", "الأصول")],
      ...(potsOn(state) ? [] : [["funds", L("Pots", "الصناديق")]]), ...(isEmergencyConfigured(state) ? [["emergency", L("Emergency", "الطوارئ")]] : []), ["fx", L("Rates", "سعر الصرف")]] },
    { id: "spent", name: L("This month", "الشهر ده"), look: "peach", seal: "days", about: L("Where it went, charts, Friday letter", "راحت فين، الرسوم، جواب الجمعة"), tabs: [
      ["month", L("Spending", "المصروف")], ...(has(state.budgets) ? [["budgets", L("Budgets", "الميزانيات")]] : []), ["reports", L("Charts", "الرسوم")], ["letter", L("Friday letter", "جواب الجمعة")]] },
    { id: "bills", name: L("Bills", "الفواتير"), look: "blue", seal: "bank", about: L("What’s coming, debts, subscriptions", "اللي جاي، الديون، الاشتراكات"), tabs: [
      ["upcoming", L("Coming up", "الجاي")], ["recurring", L("All bills", "كل الفواتير")], ["debts", L("Debts", "الديون")], ["subscriptions", L("Subscriptions", "الاشتراكات")]] },
    { id: "home", name: L("Home money", "مصروف البيت"), look: "rose", seal: "house", about: L("What’s left, and sending more", "فاضل كام، وتبعت منين"), tabs: [["household", L("Home money", "مصروف البيت")]] },
    { id: "plan", name: L("Plans", "الخطط"), look: "iris", seal: "rise", about: L("Your notes, pay-off dates, what if", "ملاحظاتك، نهاية الالتزامات، ماذا لو"), tabs: [
      ["plans", L("My plans", "خططي")], ...(has(state.savingsGoals) ? [["goals", L("Goals", "الأهداف")]] : []), ["freedom", L("Pay-off dates", "نهاية الالتزامات")], ["whatif", L("What if", "ماذا لو")]] },
    { id: "zakat", name: L("Zakat", "الزكاة"), look: "sand", seal: "moon", about: L("When it’s due, and how much", "ميعادها، وعليك كام"), tabs: [["zakat", L("Zakat", "الزكاة")]] },
    { id: "settings", name: L("Settings", "الإعدادات"), look: "sky", seal: "mark", about: L("Look, notifications, tools", "الشكل، الإشعارات، الأدوات"), tabs: [["settings", L("Settings", "الإعدادات")]] },
  ];
}
// The tabs of the place a page belongs to (none when it's there alone).
export const tabsFor = (state, id) => { const p = placesOf(state).find((x) => x.tabs.some(([t]) => t === id)); return p && p.tabs.length > 1 ? p.tabs : null; };
