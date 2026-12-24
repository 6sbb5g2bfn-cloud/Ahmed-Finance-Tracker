import { L } from "./i18n";

/* The menu's few places. Each opens one page that holds everything about its subject, once.
   `look` and `seal` are how its card is printed; `open` is the page. Activity and Pots have the bar
   at the bottom. Pages that belong to a place but aren't its first one open from inside it, and the
   menu's search finds them all by name. */
export const placesOf = () => [
  { id: "money", name: L("My money", "فلوسي"), look: "teal", seal: "moire", about: L("What you have, and where it is", "معاك كام، وهي فين"), open: ["place", { id: "money" }] },
  { id: "spent", name: L("This month", "الشهر ده"), look: "peach", seal: "days", about: L("What you spent, and on what", "صرفت كام، وعلى إيه"), open: ["place", { id: "spent" }] },
  { id: "bills", name: L("Bills", "الفواتير"), look: "blue", seal: "bank", about: L("What’s due, and when it ends", "عليك إيه، وبيخلص إمتى"), open: ["place", { id: "bills" }] },
  { id: "home", name: L("Home money", "مصروف البيت"), look: "rose", seal: "house", about: L("What’s left, and sending more", "فاضل كام، وتبعت منين"), open: ["household", {}] },
  { id: "plan", name: L("Plans", "الخطط"), look: "sand", seal: "rise", about: L("What you’re thinking about", "اللي بتفكر فيه"), open: ["plans", {}] },
  { id: "zakat", name: L("Zakat", "الزكاة"), look: "iris", seal: "moon", about: L("When it’s due, and how much", "ميعادها، وعليك كام"), open: ["zakat", {}] },
  { id: "settings", name: L("Settings", "الإعدادات"), look: "sky", seal: "mark", about: L("Look, notifications, tools", "الشكل، الإشعارات، الأدوات"), open: ["settings", {}] },
];
// Pages that now live inside a place: opening one from anywhere opens the place, at that part of it.
const INSIDE = { wealth: ["money"], accounts: ["money", "spend"], investments: ["money", "inv"], month: ["spent"], upcoming: ["bills"], recurring: ["bills"], freedom: ["bills", "ends"] };
export const placeFor = (id, params = {}) => { const p = INSIDE[id]; return p ? ["place", { id: p[0], ...(p[1] ? { start: p[1] } : {}), ...(params.key ? { month: params.key } : {}), name: placesOf().find((x) => x.id === p[0]).name }] : [id, params]; };
export const placeOf = (id) => INSIDE[id]?.[0] || placesOf().find((x) => x.open[0] === id)?.id;
