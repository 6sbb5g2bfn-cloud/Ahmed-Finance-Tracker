import { L } from "../lib/i18n";
import { placesOf } from "../lib/places";
import { addDaysISO, todayISO } from "../lib/utils";

/* What the tour says, and where it stands while it says it. A chapter is one part of the app:
   { id, name, about, look, seal, steps }, and a step is
   { on:   the page, as the trail of pages it's reached by
     over: what's open over it ("add", "transfer", "pay")
     at:   the part to light: a data-tour name, "$x" for a part of a statement, or any selector.
           Several are lit as one; one that isn't on this page is left out.
     tap:  you do it yourself: a tap on the lit part goes on
     set:  what the page needs first, so going back works as well: ["front", card], ["fill"] (an
           amount typed in the pot) or ["open"] (the first bill, opened)
     round: the lit part is a round button
     drag: [from, to] shows a finger carrying one onto the other
     t, x: the title and the text, [English, Arabic], or a function of your currency }
   Keep them short: a title that says it, and two sentences at most. */

const home = [{ id: "dashboard" }], menu = [{ id: "menu" }], pots = [{ id: "funds" }], activity = [{ id: "transactions" }];
const inMenu = (id, more) => () => { const p = placesOf().find((x) => x.id === id); return [{ id: "menu" }, { id: p.open[0], params: { ...p.open[1], ...more?.(), name: p.name } }]; };
// in the first days of a month there's little to show in it yet: the last one tells it better
const full = () => { const now = todayISO(); return Number(now.slice(8)) < 7 ? { month: addDaysISO(`${now.slice(0, 7)}-01`, -1).slice(0, 7) } : {}; };
const money = inMenu("money"), spent = inMenu("spent", full), bills = inMenu("bills"), house = inMenu("home"), zakat = inMenu("zakat"), settings = inMenu("settings"), plans = inMenu("plan");
const car = () => [...pots, { id: "funds", params: { open: "p-car", name: L("New car", "عربية جديدة") } }];
const bank = () => [...money(), { id: "account", params: { id: "bank", name: L("Main bank", "البنك") } }];

export const CHAPTERS = [
  { id: "home", name: ["Home", "الرئيسية"], about: ["What you see first", "أول حاجة بتشوفها"], look: "sky", seal: "rosette", steps: [
    { on: home, at: "wallet", set: ["front", "accounts"], t: ["Each card answers one question", "كل كارت بيجاوب على سؤال"], x: ["What’s in hand, what the month took, what you own. The figures always show. These are an example: nothing here touches your account.", "في إيدك كام، الشهر ده راح فيه كام، وفلوسك كلها كام. الأرقام ظاهرة على طول. واللي قدامك ده مثال، ومفيش حاجة هنا بتلمس حسابك."] },
    { on: home, at: "card-accounts", set: ["front", "accounts"], t: ["What you can really spend", "اللي تقدر تصرفه فعلًا"], x: ["Your banks and your cash, without what you’ve set aside in pots or invested.", "البنوك والكاش، من غير اللي شايله في الصناديق أو مستثمره."] },
    { on: home, at: "strip-month", tap: true, set: ["front", "accounts"], t: ["Bring a card forward", "هات كارت قدام"], x: ["Tap This month. One more tap on it would open its page.", "اضغط على «الشهر ده». ولو ضغطت عليه مرة كمان، صفحته تفتح."] },
    { on: home, at: "card-month", set: ["front", "month"], t: ["How the month is going", "الشهر ماشي إزاي"], x: ["What you’ve spent, what’s left of the limit you set, and how much that is a day.", "صرفت كام، وفاضل كام من الليميت اللي حددته، وده يطلع كام في اليوم."] },
    { on: home, at: "quick", t: ["What you do most", "أكتر حاجات بتعملها"], x: ["Move money between your accounts, send the home money, or scan a receipt, in one tap.", "حوّل بين حساباتك، أو ابعت مصروف البيت، أو صوّر فاتورة، بضغطة واحدة."] },
    { on: home, at: "next", t: ["What’s coming, with its date", "اللي جاي بميعاده"], x: ["Rent, bills, installments and your salary. When you pay one, tap it here and it’s recorded.", "الإيجار والفواتير والأقساط والمرتب. ولما تدفع حاجة، اضغط عليها هنا وتتسجل."] },
    { on: home, at: "hide", round: true, t: ["Someone sitting beside you?", "حد قاعد جنبك؟"], x: ["The eye turns every amount into dots. Tap it again and they’re back.", "العين بتخفي كل الأرقام. اضغطها تاني وترجع."] },
  ] },
  { id: "add", name: ["Adding", "التسجيل"], about: ["Type it, say it or scan it", "كتابة، أو بصوتك، أو بصورة"], look: "gold", seal: "sun", steps: [
    { on: home, at: "add", round: true, tap: true, t: ["It all starts with the plus", "كل حاجة بتبدأ من زرار الزائد"], x: ["What you pay, what comes in, and moves between your accounts. Tap it.", "اللي بتدفعه، واللي بيدخلك، والتحويل بين حساباتك. اضغط عليه."] },
    { on: home, over: "add", at: ["kind", "much"], t: ["How much?", "كام؟"], x: ["Type it, or work it out on the calculator beside it. Paid in another currency? Pick it, and what left your account is worked out for you.", "اكتب المبلغ، أو احسبه بالآلة الحاسبة اللي جنبه. دفعت بعملة تانية؟ اختارها، واللي اتخصم من حسابك بيتحسب لوحده."] },
    { on: home, over: "add", at: ["cat", "acc"], t: ["On what, and from where", "على إيه، ومنين"], x: ["The ones you use most come first. The account’s balance follows by itself.", "اللي بتستخدمه أكتر بييجي في الأول. ورصيد الحساب بيتظبط لوحده."] },
    { on: home, over: "add", at: "scan", t: ["Or take a photo of the receipt", "أو صوّر الفاتورة"], x: ["A photo, a screenshot of an order, or a PDF. It reads every item and puts each one in its category.", "صورة، أو سكرين شوت أوردر، أو PDF. بيقرا كل حاجة فيها ويحطها في فئتها."] },
    { on: home, over: "add", at: "say", t: ["Or tell it your whole day", "أو قوله يومك كله"], x: ["“Taxi 25, lunch 40”, written or spoken. It splits them up, and you check them before they’re saved.", "«تاكسي 25، غدا 40»، كتابة أو بصوتك. بيقسمهم، وانت تراجعهم قبل ما يتحفظوا."] },
    { on: home, over: "add", at: "owed", t: ["Was part of it for someone else?", "جزء منها كان لحد تاني؟"], x: ["Say who and how much. It’s kept as money they owe you, not as your spending.", "قول مين وكام. بيتكتب فلوس ليك عنده، مش من مصروفك."] },
    { on: home, over: "add", at: "fee", t: ["Did the bank charge a fee?", "البنك خد رسوم؟"], x: (cur) => (cur === "EGP" ? ["Add it here and it goes out with the payment. InstaPay’s fee is worked out for you.", "ضيفها هنا وتتخصم مع الدفعة. ورسوم انستا باي بتتحسب لوحدها."] : ["Add it here and it goes out with the payment.", "ضيفها هنا وتتخصم مع الدفعة."]) },
    { on: home, over: "transfer", at: ["much", "acc", "to"], t: ["A transfer isn’t spending", "التحويل مش مصروف"], x: ["Money leaves one account and lands in another, so what you own stays the same. Only the fee counts as spent.", "الفلوس بتخرج من حساب وتدخل حساب تاني، فإجمالي فلوسك زي ما هو. الرسوم بس هي اللي بتتحسب مصروف."] },
  ] },
  { id: "activity", name: ["Activity", "المعاملات"], about: ["Everything you’ve recorded", "كل اللي سجلته"], look: "mauve", seal: "waves", steps: [
    { on: activity, at: ["day-0", "day-1", "day-2"], t: ["Everything, day by day", "كل حاجة، يوم بيوم"], x: ["Tap a line to change it. Swipe it right to repeat it today, or left to delete it.", "اضغط على سطر تعدّله. اسحبه يمين يتكرر النهارده، أو شمال يتمسح."] },
    { on: activity, at: "find", t: ["Find anything", "دوّر على أي حاجة"], x: ["By a word, or with the filter: account, category, dates. What it adds up to shows on top.", "بكلمة، أو بالفلتر: الحساب والفئة والتاريخ. وإجمالي اللي لقيته بيظهر فوق."] },
  ] },
  { id: "pots", name: ["Pots", "الصناديق"], about: ["What your money is for", "فلوسك دي لإيه"], look: "sage", seal: "arches", steps: [
    { on: pots, at: "board", t: ["Money with a purpose", "فلوس ليها غرض"], x: ["It stays where it is, in your bank. The pot says what it’s for, and takes it out of what you can spend.", "الفلوس بتفضل مكانها في البنك. الصندوق بيقول هي لإيه، وبيشيلها من «في إيدك»."] },
    { on: pots, at: "pot-p-car", tap: true, t: ["The dial fills as it does", "القرص بيتملي معاه"], x: ["Every dark line on it is a part of the goal you’ve reached. Tap New car.", "كل خط غامق عليه جزء من الهدف وصلت له. اضغط على «عربية جديدة»."] },
    { on: car, at: "pot", t: ["When you’ll get there", "هتوصل إمتى"], x: ["When it’s full at what you put in each month, and what it takes to make your date.", "هيكمل إمتى باللي بتحطه كل شهر، ومحتاج كام في الشهر عشان تلحق ميعادك."] },
    { on: car, at: "pot-month", t: ["What goes in each month", "بيدخله كام كل شهر"], x: ["Your target for the month, and how much of it is in so far. Tap Change to set another.", "هدف الشهر، ودخل منه كام لحد دلوقتي. ومن «غيّره» تحط رقم تاني."] },
    { on: car, at: "pot-quick", tap: true, t: ["Add to it right here", "ضيف فيه من هنا"], x: ["Type an amount, or take one of these. Tap any of them.", "اكتب المبلغ، أو خد واحد من دول. اضغط على أي واحد."] },
    { on: car, at: ["pot-from", "pot-mates"], set: ["fill"], t: ["Then say where it’s from", "وبعدين قول جاي منين"], x: ["One of your accounts, new money, or another pot. Taking out works the same way.", "حساب من حساباتك، أو فلوس جديدة، أو صندوق تاني. والسحب بنفس الطريقة."] },
    { on: pots, at: "board", drag: ["pot-p-invest", "pot-p-trip"], t: ["Or drag one onto another", "أو اسحب صندوق على صندوق"], x: ["Hold a pot, then drop it on the one the money should go to.", "امسك الصندوق، وسيبه فوق اللي عايز الفلوس تروح له."] },
    { on: pots, at: "pot-links", t: ["Make the ones you need", "اعمل اللي محتاجه"], x: ["A goal, an emergency fund, or the money you live on. With Big payments, a pot pays for something like the school fees when they’re due.", "هدف، أو طوارئ، أو مصروف المعيشة. ومن «الدفعات الكبيرة» تخلي صندوق يدفع حاجة زي مصاريف المدرسة في ميعادها."] },
  ] },
  { id: "money", name: ["Menu and My money", "القائمة وفلوسي"], about: ["What you have, and where", "معاك كام، وهي فين"], look: "teal", seal: "moire", steps: [
    { on: menu, at: "places", t: ["Seven cards hold the rest", "الباقي كله في سبع كروت"], x: ["Each one shows its figure before you open it. Inside, they all read the same way: a statement, from top to bottom.", "كل كارت بيوريك رقمه قبل ما تفتحه. ومن جوه كلهم زي بعض: كشف حساب من فوق لتحت."] },
    { on: menu, at: "ask", t: ["Ask about your money", "اسأل عن فلوسك"], x: ["“How much went on taxis last month?” It answers from your own figures. It finds pages and accounts by name too.", "«صرفت كام على التاكسي الشهر اللي فات؟» بيرد من أرقامك. وبيلاقي الصفحات والحسابات بأساميها كمان."] },
    { on: money, at: ["$spend", "$aside", "$inv"], t: ["All of it, part by part", "فلوسك كلها، جزء جزء"], x: ["In hand, set aside, invested. After them, what you own and what you owe, down to one last line.", "في إيدك، ومتشال، ومستثمر. وبعدهم أملاكك واللي عليك، لحد آخر سطر: الإجمالي."] },
    { on: money, at: "[data-sec=spend] button", tap: true, t: ["Any line opens", "أي سطر بيفتح"], x: ["Tap the bank to see what’s behind it.", "اضغط على البنك تشوف اللي وراه."] },
    { on: bank, at: "balance", t: ["Not what your bank says?", "مش نفس رقم البنك؟"], x: ["Type what the bank shows. The difference is saved for you, and stays out of your spending.", "اكتب الرقم اللي في البنك. الفرق بيتسجل لوحده، ومش بيتحسب من مصروفك."] },
  ] },
  { id: "spent", name: ["This month", "الشهر ده"], about: ["What went, and on what", "صرفت كام، وعلى إيه"], look: "peach", seal: "days", steps: [
    { on: spent, at: "head", t: ["A limit you set", "ليميت انت بتحدده"], x: ["You choose the amount, and what stays out of it, like the rent and the bills.", "انت بتختار الرقم، وبتختار إيه اللي بره منه، زي الإيجار والفواتير."] },
    { on: spent, at: "$went", t: ["Where it went", "راحت فين"], x: ["From the biggest down. Tap one and you see every payment in it.", "من الأكبر للأصغر. اضغط على أي واحدة تشوف كل اللي اتدفع فيها."] },
    { on: spent, at: "$days", t: ["The days you spent on", "الأيام اللي صرفت فيها"], x: ["Slide your finger along them. Each day says what was paid on it.", "مشّي صباعك عليهم. كل يوم بيقولك اتدفع فيه إيه."] },
    { on: spent, at: "$before", t: ["Against your other months", "قصاد الشهور التانية"], x: ["Tap a month, and the whole page turns to it.", "اضغط على شهر، والصفحة كلها تتحول له."] },
    { on: spent, at: "$got", t: ["What you really buy", "بتشتري إيه فعلًا"], x: ["The receipts you scan add up here, item by item.", "الفواتير اللي بتصوّرها بتتجمع هنا، حاجة حاجة."] },
  ] },
  { id: "bills", name: ["Bills", "الفواتير"], about: ["What’s due, and until when", "عليك إيه، وبيخلص إمتى"], look: "blue", seal: "bank", steps: [
    { on: bills, at: "section[data-sec]", t: ["Everything with a due date", "كل اللي بتدفعه بميعاد"], x: ["Rent, installments, savings circles, subscriptions. Write each one once, and it’s here every time it’s due.", "إيجار، أقساط، جمعيات، اشتراكات. اكتب كل واحدة مرة، وهتلاقيها هنا كل ما ييجي ميعادها."] },
    { on: bills, at: "section[data-sec] button", tap: true, t: ["Paid one?", "دفعت واحدة؟"], x: ["Tap its line to open it.", "اضغط على سطرها تفتحها."] },
    { on: bills, at: ".l-sheet", set: ["open"], t: ["Everything about it", "كل حاجة عنها"], x: ["When it’s due, which account pays it, and how many are left. From here you record the payment, or change it.", "ميعادها، وبتتدفع من أنهي حساب، وفاضل منها كام. ومن هنا تسجّل الدفع، أو تعدّلها."] },
    { on: bills, over: "pay", at: ".l-sheet", t: ["It’s filled in already", "كل حاجة جاهزة"], x: ["The amount, the day and the account. Change what was different, add a fee if there was one, and confirm.", "المبلغ واليوم والحساب. غيّر اللي اختلف، وضيف الرسوم لو فيه، وأكّد."] },
    { on: bills, at: "$ends", t: ["When each one ends", "كل واحدة بتخلص إمتى"], x: ["How many payments are left, and the month you’re done with it.", "فاضل كام دفعة، والشهر اللي هتخلص فيه منها."] },
  ] },
  { id: "house", name: ["Home money", "مصروف البيت"], about: ["One account for two", "حساب واحد ليكم انتو الاتنين"], look: "rose", seal: "house", steps: [
    { on: house, at: "head", t: ["One account, two phones", "حساب واحد على موبايلين"], x: ["One of you keeps the home account and shares it from Settings. The other sees that account, and nothing else.", "واحد فيكم بيمسك حساب البيت ويشاركه من الإعدادات. والتاني بيشوف الحساب ده بس، ومفيش حاجة غيره."] },
    { on: house, at: "send", t: ["Send it from here", "ابعته من هنا"], x: ["It leaves your account and lands in this one, and the other phone gets a notification.", "بيخرج من حسابك ويدخل في الحساب ده، والموبايل التاني بيجيله إشعار."] },
    { on: house, at: "$went", t: ["What it went on", "اتصرف في إيه"], x: ["Everything the house paid for, by category, then one by one under it.", "كل اللي البيت دفعه، بالفئة، وتحتها واحدة واحدة."] },
  ] },
  { id: "plans", name: ["Plans and zakat", "الخطط والزكاة"], about: ["Ahead, and once a year", "فكّر لقدام، واللي عليك كل سنة"], look: "iris", seal: "moon", steps: [
    { on: plans, at: "plan", t: ["A page to think on", "ورقة تفكّر فيها"], x: ["What would come in, what would go out, and what’s left. Nothing on it is recorded, and you can draw on it too.", "إيه اللي هيدخل، وإيه اللي هيخرج، وفاضل كام. مفيش حاجة فيها بتتسجل، وتقدر ترسم عليها كمان."] },
    { on: zakat, at: ["$cash", "$gold"], t: ["Zakat adds itself up", "الزكاة بتتحسب لوحدها"], x: ["Your accounts, your gold at today’s price and what people owe you, less what you owe. Untick anything that shouldn’t count.", "حساباتك، ودهبك بسعر النهارده، وفلوسك عند الناس، ناقص اللي عليك. وشيل العلامة من أي حاجة ماتتحسبش."] },
    { on: zakat, at: "[data-more=day]", t: ["Set the day it’s due", "حدد يوم زكاتك"], x: ["Pick your Hijri day once. As it gets near, its card joins the ones on Home.", "اختار يومك الهجري مرة واحدة. ولما يقرّب، الكارت بتاعها بيطلع في الرئيسية."] },
  ] },
  { id: "phone", name: ["Your phone", "موبايلك"], about: ["Look, reminders, shortcuts", "الشكل والتنبيهات والاختصارات"], look: "sand", seal: "mark", steps: [
    { on: settings, at: "$look", t: ["Make it yours", "خليه على ذوقك"], x: ["The background, the shape of the cards, the letters, dark mode, Arabic or English. Change them any time.", "الخلفية، وشكل الكروت، والخط، والوضع الليلي، وعربي أو إنجليزي. غيّرهم في أي وقت."] },
    { on: settings, at: "$notif", t: ["It tells you in time", "بيقولك في وقتها"], x: ["Turn it on for this phone, then choose what’s worth hearing: a bill due tomorrow, an account that won’t cover it, how close the limit is.", "شغّلها على موبايلك، واختار إيه اللي يستاهل يوصلك: فاتورة بكرة، حساب مش هيكفّي، قرّبت من الليميت."] },
    { on: settings, at: "$fast", t: ["Record without opening it", "سجّل من غير ما تفتحه"], x: ["Widgets, a double tap on the back of the iPhone, or bank messages that record themselves. Each has its steps inside.", "الـ widgets، أو ضغطتين على ضهر الآيفون، أو رسايل البنك تتسجل لوحدها. وكل واحدة خطواتها جواها."] },
    { on: settings, at: "$sort", t: ["Your own accounts and categories", "حساباتك وفئاتك انت"], x: ["Add, rename and group them your way. Sharing an account and bringing in a bank statement are here too.", "ضيف وسمّي ورتّب براحتك. ومشاركة حساب، واستيراد كشف حساب من البنك، هنا كمان."] },
    { on: settings, at: ["$safe", "$data"], t: ["Locked, and yours to keep", "مقفول، وبياناتك معاك"], x: ["Open it with Face ID, and save a copy of everything whenever you like.", "افتحه بـ Face ID، واحفظ نسخة من كل حاجة وقت ما تحب."] },
  ] },
];
export const BASICS = 2; // the first chapters, enough to start on
