import { L } from "../lib/i18n";
import { addDaysISO, todayISO } from "../lib/utils";

/* The invented life the tour is told on: a salary, two banks, a few pots, the bills, a home account
   shared with someone. Written in your language and your currency, around today's date, as rows of the
   database (tour/store.js keeps them in memory). Nobody's figures. */
export const SAMPLE = "sample";
const HER = "sample-home";

// what the same life costs in each currency, and what a dollar and a gram of 24k gold go for there
const PLACES = { EGP: [1, 53, 6180], SAR: [0.25, 3.75, 430], AED: [0.25, 3.67, 421], USD: [0.07, 1, 115], EUR: [0.065, 0.92, 106], GBP: [0.055, 0.79, 91], KWD: [0.02, 0.31, 35] };

const pad = (n) => String(n).padStart(2, "0");
// day `d` of the month `m` months away; a short month stops at its last day
function dayOf(m, d) {
  const [y, mo] = todayISO().split("-").map(Number), at = new Date(Date.UTC(y, mo - 1 + m, 1)), last = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 0)).getUTCDate();
  return `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}-${pad(Math.min(d, last))}`;
}

// an ordinary month: day, what for, a note, how much
const month = () => [
  [1, "food", L("Big shop", "طلبات الشهر"), 1450], [2, "fuel", "", 750], [3, "coffee", "", 95], [4, "eat", L("Dinner out", "عشا بره"), 820], [5, "chemist", "", 310], [6, "food", "", 540], [8, "taxi", "", 140],
  [9, "clothes", L("Shoes", "جزمة"), 1900], [10, "coffee", "", 85], [11, "food", L("Vegetables", "خضار"), 690], [12, "gifts", L("Birthday present", "هدية عيد ميلاد"), 1200], [13, "eat", L("Lunch", "غدا"), 420], [14, "doctor", L("Dentist", "دكتور الأسنان"), 900],
  [15, "fuel", "", 750], [16, "food", "", 380], [17, "coffee", "", 110], [18, "school", L("Books", "كتب"), 460], [19, "family", L("For my mother", "لماما"), 2500], [20, "food", L("Supermarket", "سوبر ماركت"), 1120], [21, "taxi", "", 160],
  [22, "eat", L("Dinner out", "عشا بره"), 760], [23, "clothes", L("Jacket", "جاكيت"), 1600], [24, "coffee", "", 90], [25, "chemist", "", 240], [26, "fuel", "", 750], [27, "food", "", 620], [28, "gifts", "", 700]];

export function sampleTables({ currency = "EGP", appearance, dark, speech }) {
  const cur = PLACES[currency] ? currency : "EGP", [k, dollar, p24] = PLACES[cur], today = todayISO();
  const m = (x) => { const v = x * k, step = v >= 20000 ? 500 : v >= 2000 ? 50 : v >= 200 ? 5 : 1; return Math.max(1, Math.round(v / step) * step); };
  const own = (id, more) => ({ id, user_id: SAMPLE, created_at: `${addDaysISO(today, -200)}T09:00:00Z`, ...more });
  const abroad = cur === "USD" ? "EUR" : "USD", rate = cur === "USD" ? 1.08 : dollar;

  const accounts = [["bank", L("Main bank", "البنك"), "bank"], ["cash", L("Cash", "كاش"), "cash"], ["savings", L("Savings account", "حساب التوفير"), "savings"], ["shares", L("Shares", "أسهم"), "savings"], ["dollars", abroad === "USD" ? L("Dollars", "دولارات") : L("Euros", "يورو"), "cash", abroad], ["card", L("Credit card", "كريدت كارد"), "credit"]]
    .map(([id, name, type, c]) => own(id, { name, type, currency: c || cur, status: "active", initial_balance: 0 }));

  const cat = (id, name, icon, parent, more) => own(`c-${id}`, { name, icon, type: "expense", core: false, parent_id: parent ? `c-${parent}` : null, exclude_from_spending: false, ...more });
  const categories = [
    cat("home", L("Home", "البيت"), "Home"), cat("food", L("Groceries", "طلبات البيت"), "ShoppingCart", "home"), cat("rent", L("Rent", "الإيجار"), "Home"),
    cat("out", L("Eating out", "أكل بره"), "Utensils"), cat("eat", L("Restaurants", "مطاعم"), "Utensils", "out"), cat("coffee", L("Coffee", "قهوة"), "Coffee", "out"),
    cat("way", L("Getting around", "مواصلات"), "Car"), cat("fuel", L("Fuel", "بنزين"), "Fuel", "way"), cat("taxi", L("Taxi", "تاكسي"), "Car", "way"),
    cat("health", L("Health", "صحة"), "Heart"), cat("chemist", L("Pharmacy", "صيدلية"), "Heart", "health"), cat("doctor", L("Doctor", "دكتور"), "Heart", "health"),
    cat("clothes", L("Clothes", "لبس"), "ShoppingBag"), cat("gifts", L("Gifts", "هدايا"), "Gift"), cat("school", L("School", "المدرسة"), "BookOpen"), cat("family", L("Family", "الأهل"), "Users"),
    cat("house", L("Home money", "مصروف البيت"), "Home"), cat("bills", L("Bills", "فواتير"), "Zap"), cat("saving", L("Saving", "ادخار"), "PiggyBank", null, { exclude_from_spending: true }),
    cat("salary", L("Salary", "المرتب"), "Briefcase", null, { type: "income" }), cat("other", L("Other", "دخل تاني"), "MoreHorizontal", null, { type: "income" })];

  /* ---- what was paid and what came in: this month so far, and the four before it ---- */
  const transactions = [];
  let n = 0;
  const put = (type, amount, category, account, date, notes = "", more) => { if (date <= today) transactions.push(own(`t-${++n}`, { type, amount, category_id: category ? `c-${category}` : null, account_id: account, to_account_id: null, date, notes, created_at: `${date}T12:${pad(n % 60)}:00Z`, ...more })); };
  for (let back = -4; back <= 0; back++) {
    const on = (d) => dayOf(back, d), wobble = [1.1, 0.94, 1.06, 0.9, 1][back + 4];
    put("income", m(52000), "salary", "bank", on(1), L("Salary", "المرتب"));
    put("expense", m(9000), "rent", "bank", on(1), L("Rent", "الإيجار"));
    put("expense", m(7000), "house", "bank", on(1), L("Home money", "مصروف البيت"));
    put("expense", m(650), "bills", "bank", on(5), L("Internet and mobile", "نت وموبايل"));
    put("expense", m(4200), "bills", "bank", on(10), L("Car installment", "قسط العربية"));
    put("transfer", m(9000), null, "bank", on(2), "", { to_account_id: "savings" });
    for (const [d, c, note, v] of month()) put("expense", Math.max(1, m(v * wobble)), c, ["coffee", "taxi", "chemist"].includes(c) ? "cash" : ["clothes", "gifts"].includes(c) && back === 0 ? "card" : "bank", on(d), note);
  }
  put("transfer", m(3000), null, "bank", addDaysISO(today, -3), "", { to_account_id: "cash" });

  /* ---- balances ---- */
  const holds = { bank: m(38400), cash: m(2650), savings: m(212000), shares: m(40000), dollars: 1000 };
  const moved = (id) => transactions.reduce((s, x) => s + (x.account_id === id ? (x.type === "income" ? x.amount : -x.amount) : 0) + (x.to_account_id === id ? x.amount : 0), 0);
  for (const a of accounts) if (a.id !== "card") a.initial_balance = holds[a.id] - moved(a.id);

  /* ---- what's due ---- */
  const next = (d, gap = 0) => { const first = dayOf(0, d) > today ? 0 : 1; return dayOf(first + gap, d); };
  const bill = (id, name, amount, day, c, last, more) => own(`b-${id}`, { name, amount: m(amount), frequency: "monthly", start_date: next(day), end_date: last == null ? null : next(day, last), category_id: `c-${c}`, account_id: "bank", active: true, posted_dates: [], commitment_type: "bill", ...more });
  const recurring_payments = [
    bill("rent", L("Rent", "الإيجار"), 9000, 1, "rent", 10), bill("house", L("Home money", "مصروف البيت"), 7000, 3, "house", null), bill("net", L("Internet and mobile", "نت وموبايل"), 650, 5, "bills", null),
    bill("car", L("Car installment", "قسط العربية"), 4200, 10, "bills", 13), bill("circle", L("Savings circle", "جمعية الشغل"), 5000, 15, "saving", 4),
    bill("school", L("School fees", "مصاريف المدرسة"), 12000, 12, "school", 14, { frequency: "quarterly", start_date: next(12, 1) }), bill("gym", L("Gym", "الجيم"), 600, 8, "health", null, { active: false })];
  const paid = [5, 4, 3, 2, 1].map((back) => ({ id: `p-${back}`, date: dayOf(-back, 20), amount: m(2500) }));
  const installments = [own("i-phone", { name: L("Phone", "الموبايل"), total_amount: m(2500) * 12, monthly_payment: m(2500), number_of_payments: 12, start_date: dayOf(dayOf(0, 20) > today ? -5 : -4, 20), category_id: "c-bills", account_id: "bank", payments: paid })];
  const debt = (id, direction, person, amount, notes) => own(`d-${id}`, { direction, person, amount: m(amount), currency: cur, date: addDaysISO(today, -12), due_date: null, notes, status: "open", payments: [] });
  const debts = [debt("karim", "owed", L("Karim", "كريم"), 1500, L("Match tickets", "تذاكر الماتش")), debt("mona", "owe", L("Mona", "منى"), 800, "")];
  const assets = [own("a-gold", { name: L("Gold bar", "سبيكة دهب"), type: "gold", cost_basis: Math.round(p24 * 50 * 0.7), current_value: p24 * 50, weight_grams: 50, karat: "24k", purchase_date: addDaysISO(today, -400), notes: "" }), own("a-car", { name: L("The car", "العربية"), type: "other", cost_basis: m(420000), current_value: m(420000), weight_grams: null, karat: null, purchase_date: addDaysISO(today, -700), notes: "" })];

  /* ---- two receipts, read line by line ---- */
  const shops = transactions.filter((x) => x.category_id === "c-food").slice(-2), things = [[L("Olive oil", "زيت زيتون"), 0.24, "Food"], [L("Diapers", "حفاضات"), 0.22, "Baby & kids"], [L("Washing powder", "مسحوق غسيل"), 0.17, "Cleaning"], [L("Coffee, 250 g", "قهوة 250 جرام"), 0.15, "Drinks"], [L("Cheese", "جبنة رومي"), 0.13, "Food"], [L("Milk", "لبن"), 0.09, "Food"]];
  const receipt_items = shops.flatMap((x, i) => things.filter((_, j) => i || j % 2 === 0).map(([name, part, group], j) => own(`r-${i}-${j}`, { transaction_id: x.id, name, amount: Math.max(1, Math.round(x.amount * part)), item_group: group, quantity: 1, unit_price: null, category_id: "c-food", owed_by: null })));

  /* ---- the home account, kept by the other person and shared with you ---- */
  const hers = (row) => ({ ...row, user_id: HER });
  accounts.push(hers(own("h-acc", { name: L("Home money", "مصروف البيت"), type: "bank", currency: cur, status: "active", initial_balance: m(900) })));
  [["market", L("Groceries", "سوبر ماركت")], ["nursery", L("Nursery", "حضانة")], ["ride", L("Transport", "مواصلات")]].forEach(([id, name]) => categories.push(hers(cat(`h-${id}`, name, "ShoppingCart"))));
  [[1, 7000, null, "", "income"], [1, 640, "market", ""], [2, 1500, "nursery", ""], [4, 210, "market", L("Bakery", "مخبز")], [7, 120, "ride", ""], [9, 780, "market", ""], [13, 95, "ride", ""], [16, 460, "market", L("Vegetables", "خضار وفاكهة")], [20, 690, "market", ""], [25, 330, "market", ""]]
    .forEach(([d, v, c, note, type], i) => { const date = dayOf(0, d); if (date <= today) transactions.push(hers(own(`h-t-${i}`, { type: type || "expense", amount: m(v), category_id: c ? `c-h-${c}` : null, account_id: "h-acc", to_account_id: null, date, notes: note, created_at: `${date}T10:00:00Z` }))); });
  const account_shares = [{ id: "share", owner_id: HER, viewer_id: SAMPLE, account_id: "h-acc", owner_name: L("Sara", "سارة"), owner_email: "", can_fix: true, created_at: `${addDaysISO(today, -90)}T09:00:00Z` }];

  /* ---- pots, the limit, a plan ---- */
  const part = (name, amount, more) => ({ name, accountId: "savings", ...(amount === "rest" ? { rest: true } : { amount: m(amount) }), ...more }), both = (en, ar) => [en, ar], bankName = both("Savings account", "حساب التوفير");
  const funds = [
    { id: "p-safe", kind: "safety", look: "blue", name: both("Emergency", "الطوارئ"), items: [part(bankName, 90000, { target: m(120000), monthly: m(3000) }), { name: both("Kept at home", "في البيت"), accountId: "dollars", target: 1000 }] },
    { id: "p-car", kind: "goal", look: "sage", name: both("New car", "عربية جديدة"), goal: m(180000), by: dayOf(14, 1).slice(0, 7), since: dayOf(-6, 1).slice(0, 7), items: [part(bankName, 84000, { monthly: m(5000) })] },
    { id: "p-trip", kind: "goal", look: "peach", name: both("Umrah", "عمرة"), goal: m(60000), by: dayOf(5, 1).slice(0, 7), since: dayOf(-4, 1).slice(0, 7), items: [part(bankName, "rest", { monthly: m(4000) })] },
    { id: "p-invest", kind: "invest", look: "mauve", name: both("Investing", "الاستثمار"), items: [{ name: both("Shares", "أسهم"), accountId: "shares", target: m(100000), monthly: m(3000) }] }];
  const line = (isIn, text, amount) => ({ id: `l-${text}`, in: isIn, text, amount: String(m(amount)), cur });
  const plans = [{ id: "plan", title: L("Redoing the apartment", "توضيب الشقة"), note: "", at: today, lines: [line(true, L("From savings", "من التوفير"), 60000), line(true, L("Savings circle", "الجمعية"), 30000), line(false, L("Kitchen", "المطبخ"), 42000), line(false, L("Paint", "الدهان"), 18000), line(false, L("Curtains", "الستاير"), 9000)] }];

  const extras = {
    tourDone: true, appearance, speech, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, funds, plans,
    monthCard: { limit: m(24000), exclude: ["c-rent", "c-bills", "c-house", "c-school"] },
    investAccounts: { shares: { value: m(43200), ledger: holds.shares, date: today } },
    goldAuto: { date: today, p24, p21: Math.round((p24 * 21) / 24), at: new Date().toISOString() },
  };
  const user_settings = [{ user_id: SAMPLE, currency: cur, theme: dark ? "dark" : "light", reminders_enabled: true, push_enabled: false, face_id_enabled: false, face_id_credential_id: null, fx_overrides: { [abroad]: rate }, emergency_fund: null, zakat: null, extras, updated_at: new Date().toISOString() }];
  return { user_settings, accounts, categories, transactions, recurring_payments, installments, debts, budgets: [], savings_goals: [], assets, receipt_items, account_shares, plan_sketches: [] };
}
