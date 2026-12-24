import {
  Landmark, Banknote, CreditCard, Wallet, PiggyBank, Coins, Building2, TrendingUp, Gem,
  Utensils, ShoppingCart, ShoppingBag, Fuel, Car, Coffee, Film, Heart, Zap, Gift,
  Briefcase, Laptop, CircleDollarSign, Home, Repeat, User, MoreHorizontal, Tag,
  Plane, Users, HandHeart, Shirt, Stethoscope,
} from "lucide-react";
import { ASSET_KINDS, BRIGHT_HUES, CATEGORY_HUES, INK_HUES, NIGHT_HUES } from "./kinds";

/* =========================================================================
   THEME TOKENS — design "B" (Dec 2026): bright, friendly, colourful.
   Violet is the brand/action colour; every category family gets its own hue.
   Token names are kept from the old "Ledger" theme so every screen keeps
   working: ink = primary action colour, hero = the big summary card.
   ========================================================================= */
export const LIGHT = {
  bg: "#F4F5FA", bgAlt: "#ECEDF4", card: "#FFFFFF", ink: "#5B4BDB",
  hero: "#5B4BDB", heroText: "#FFFFFF", text: "#1B1D2A", textSoft: "#636780",
  textFaint: "#8E92A8", line: "#E6E7EF", lineStrong: "#D3D5E2",
  green: "#16866F", greenSoft: "#E3F6F2", red: "#D93B6E", redSoft: "#FDEBF1",
  gold: "#E8741F", goldSoft: "#FFF2E6", blue: "#4C5FD5", blueSoft: "#EEF0FF",
  plum: "#8B5CF6", teal: "#2EB8A6",
  cardShadow: "0 2px 10px rgba(27,29,42,0.06)", cardBorder: "transparent", navBg: "#FFFFFF",
};
export const DARK = {
  bg: "#11121A", bgAlt: "#1A1C27", card: "#1C1E2B", ink: "#7D6FF2",
  hero: "#5B4BDB", heroText: "#FFFFFF", text: "#ECEDF5", textSoft: "#A6A9BE",
  textFaint: "#757891", line: "#2A2D3D", lineStrong: "#3A3E52",
  green: "#3DD6B5", greenSoft: "#123029", red: "#FF6B9A", redSoft: "#3A1A26",
  gold: "#FFA05C", goldSoft: "#3A2614", blue: "#8E9BFF", blueSoft: "#1E2240",
  plum: "#B79CFF", teal: "#4FD1C5",
  cardShadow: "none", cardBorder: "#2A2D3D", navBg: "#1C1E2B",
};

export { CATEGORY_HUES };
const BRIGHT_FLOW = { inst: "#6E5BD6", fixed: "#3B82B0", flex: "#E08A3C", left: "#2E9E78", deficit: "#C2364F", income: "#1B1D2A" };
const INK_FLOW = { inst: "#5D62A8", fixed: "#4F86A3", flex: "#B4694D", left: "#3F8577", deficit: "#A1223C", income: "#1C2C54" };
const NIGHT_FLOW = { inst: "#A0A4DE", fixed: "#8FBFD8", flex: "#E0A088", left: "#7FC0B2", deficit: "#E08A98", income: "#ECEFE9" };
export const FLOW_COLORS = { ...BRIGHT_FLOW }; // where the income went
export const setHues = (inks, dark) => {
  CATEGORY_HUES.splice(0, CATEGORY_HUES.length, ...(inks ? (dark ? NIGHT_HUES : INK_HUES) : BRIGHT_HUES));
  Object.assign(FLOW_COLORS, inks ? (dark ? NIGHT_FLOW : INK_FLOW) : BRIGHT_FLOW);
};

// Fonts follow the user's choice in Settings → Appearance (see lib/appearance.js)
export const FONT_DISPLAY = "var(--ml-font, 'Plus Jakarta Sans', 'IBM Plex Sans Arabic', -apple-system, sans-serif)";
// Big money figures: same as text, or an elegant serif if chosen
export const FONT_NUM = "var(--ml-font-num, 'Plus Jakarta Sans', 'IBM Plex Sans Arabic', -apple-system, sans-serif)";
export const NUM_WEIGHT = "var(--ml-num-weight, 700)";
export const FONT_UI = "var(--ml-font, 'Plus Jakarta Sans', 'IBM Plex Sans Arabic', -apple-system, sans-serif)";

export const CURRENCIES = ["EGP", "SAR", "USD", "EUR", "GBP", "AED", "KWD"];

export const FREQUENCIES = [
  { id: "once", label: "Once" },
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "quarterly", label: "Quarterly" },
  { id: "every4months", label: "Every 4 months" },
  { id: "yearly", label: "Yearly" },
];

export const ACCOUNT_TYPES = [
  { id: "bank", label: "Bank", icon: Landmark },
  { id: "cash", label: "Cash", icon: Banknote },
  { id: "credit", label: "Credit Card", icon: CreditCard },
  { id: "wallet", label: "Wallet", icon: Wallet },
  { id: "savings", label: "Savings", icon: PiggyBank },
];

const ASSET_ICONS = { gold: Coins, property: Building2, stocks: TrendingUp, other: Gem };
export const ASSET_TYPES = ASSET_KINDS.map((k) => ({ ...k, icon: ASSET_ICONS[k.id] }));

export const COMMITMENT_TYPES = [
  { id: "subscription", label: "Subscription" },
  { id: "bill", label: "Bill" },
  { id: "fixed", label: "Fixed commitment" },
  { id: "other", label: "Other" },
];

export const ICONS = {
  Utensils, ShoppingCart, ShoppingBag, Fuel, Car, Coffee, Film, Heart, Zap, Gift, Briefcase, Laptop,
  PiggyBank, CircleDollarSign, Home, Repeat, User, MoreHorizontal, Tag, Wallet, CreditCard,
  Plane, Users, HandHeart, Shirt, Stethoscope,
};

// Default categories seeded into a brand-new account on first sign-in.
// (No id here — Postgres assigns a real uuid on insert.)
export const DEFAULT_CATEGORIES = [
  { name: "Food", type: "expense", icon: "Utensils", core: true },
  { name: "Groceries", type: "expense", icon: "ShoppingCart", core: true },
  { name: "Restaurants", type: "expense", icon: "Utensils", core: true },
  { name: "Fuel", type: "expense", icon: "Fuel", core: true },
  { name: "Coffee", type: "expense", icon: "Coffee", core: true },
  { name: "Transportation", type: "expense", icon: "Car", core: true },
  { name: "Shopping", type: "expense", icon: "ShoppingBag", core: true },
  { name: "Bills", type: "expense", icon: "Zap", core: true },
  { name: "Healthcare", type: "expense", icon: "Heart", core: true },
  { name: "Entertainment", type: "expense", icon: "Film", core: true },
  { name: "Personal", type: "expense", icon: "User", core: true },
  { name: "Housing", type: "expense", icon: "Home", core: true },
  { name: "Subscriptions", type: "expense", icon: "Repeat", core: true },
  { name: "Savings", type: "expense", icon: "PiggyBank", core: true },
  { name: "Debt Payment", type: "expense", icon: "CircleDollarSign", core: true },
  { name: "Other", type: "expense", icon: "MoreHorizontal", core: true },
  { name: "Salary", type: "income", icon: "Briefcase", core: true },
  { name: "Freelance", type: "income", icon: "Laptop", core: true },
  { name: "Gifts", type: "income", icon: "Gift", core: true },
  { name: "Other Income", type: "income", icon: "MoreHorizontal", core: true },
];

// The same names for someone who starts in Arabic (the welcome page puts them in).
export const START_AR = { Food: "أكل", Groceries: "طلبات البيت", Restaurants: "مطاعم", Fuel: "بنزين", Coffee: "قهوة", Transportation: "مواصلات", Shopping: "تسوق", Bills: "فواتير", Healthcare: "صحة", Entertainment: "ترفيه", Personal: "شخصي", Housing: "السكن", Subscriptions: "اشتراكات", Savings: "ادخار", "Debt Payment": "سداد ديون", Other: "أخرى", Salary: "المرتب", Freelance: "شغل حر", Gifts: "هدايا", "Other Income": "دخل تاني" };
export const isStart = (name, en) => name === en || name === START_AR[en];

export const STORAGE_KEY = "finance-app-state-v1"; // unused now, kept only for import-file backward-compat checks
