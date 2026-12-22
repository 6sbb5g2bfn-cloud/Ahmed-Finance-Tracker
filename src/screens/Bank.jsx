import { useEffect, useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { categoryPath } from "../lib/categories";
import { lastMessage, madeByBank, newFromBank, plainNote, tryMessage } from "../lib/bank";
import { pushSupported } from "../lib/push";
import { fmtDate, fmtNum, todayISO } from "../lib/utils";
import { L, dateLocale } from "../lib/i18n";
import HomeLine, { Go } from "../components/HomeLine";
import { Num } from "../components/Wallet";
import { ConfirmDialog, GhostButton, PrimaryButton, Screen, SelectPills } from "../components/ui";

/* Bank messages: each payment message your bank sends becomes an entry, by itself.
   This page shows what came in, lets you try a message, and walks you through the iPhone part. */

const curOf = (state, id) => { const c = state.accounts.find((a) => a.id === id)?.currency; return c && c !== state.meta.currency ? c : ""; };
const nameOf = (state, id) => state.accounts.find((a) => a.id === id)?.name || "";
const amount = (state, tx) => <Num>{tx.type === "expense" ? "−" : tx.type === "income" ? "+" : ""}{fmtNum(tx.originalAmount ?? tx.amount)}{(tx.originalCurrency || curOf(state, tx.accountId)) && `\u00A0${tx.originalCurrency || curOf(state, tx.accountId)}`}</Num>;

/* On the home page, until you've looked: "Jarir, −87 SAR" or "3 new from your bank". */
export function BankLine({ state, onOpen }) {
  const list = newFromBank(state);
  if (!list.length) return null;
  const { tx } = list[0], name = plainNote(tx);
  return <HomeLine seal="bank" onClick={onOpen}>{list.length > 1 ? L(`${list.length} new from your bank`, `${list.length} جداد من البنك`) : <><bdi>{name}</bdi>{L(", ", "، ")}{amount(state, tx)}</>}</HomeLine>;
}

function Head({ children }) {
  const t = useTheme();
  return <h2 className={t.lux ? "text-[14px]" : "text-[15px] font-bold"} style={{ marginTop: 36, paddingBottom: 9, color: t.lux ? t.textSoft : t.text, borderBottom: t.lux ? `1px solid ${t.lineStrong}` : "none" }}>{children}</h2>;
}
function Text({ children, top = 12 }) {
  const t = useTheme();
  return <p className="text-[14.5px]" style={{ marginTop: top, lineHeight: "22px", color: t.textSoft }}>{children}</p>;
}
function Fact({ label, children, last }) {
  const t = useTheme();
  return <div className="flex items-baseline justify-between gap-4 text-[15px]" style={{ padding: "11px 0", borderBottom: last ? "none" : `1px solid ${t.line}` }}><span className="shrink-0" style={{ color: t.textSoft }}>{label}</span><span className="text-end min-w-0">{children}</span></div>;
}
// Copies on the tap itself (an iPhone doesn't allow it later).
function CopyBtn({ value, children }) {
  const t = useTheme(), [done, setDone] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1800); } catch { /* not allowed: the word is on screen to type */ } };
  return <button onClick={copy} className="inline-flex items-center gap-2 text-[15px] font-semibold active:opacity-60 max-w-full" style={{ minHeight: 44, color: t.lux ? t.blue : t.ink }}>{done ? <Check size={18} className="shrink-0" /> : <Copy size={18} className="shrink-0" />}<span className="truncate">{done ? L("Copied", "اتنسخ") : children}</span></button>;
}

function Steps({ words, address, onNewKey }) {
  const t = useTheme(), [ios, setIos] = useState("new"), old = ios === "old";
  const word = words[words.length - 1] || "", bar = (s) => <b style={{ fontWeight: t.lux ? 500 : 700, color: t.text }}>{s}</b>;
  const copyWord = word ? <CopyBtn value={word}>{L(<>Copy the word: <bdi>{word}</bdi></>, <>انسخ الكلمة: <bdi>{word}</bdi></>)}</CopyBtn> : null;
  const steps = [
    old ? [L(<>Open {bar("Shortcuts")}, tap {bar("Automation")}, then {bar("+")}, then {bar("Message")}.</>, <>افتح {bar("Shortcuts")} (الاختصارات)، اضغط {bar("Automation")}، وبعدها {bar("+")}، وبعدها {bar("Message")}.</>)]
      : [L(<>Open {bar("Shortcuts")} and tap {bar("+")}. If it asks you to describe the shortcut, choose to build it yourself. In the list of actions, open {bar("Automation")} and tap {bar("Message")}.</>, <>افتح {bar("Shortcuts")} (الاختصارات) واضغط {bar("+")}. لو طلب منك توصف الاختصار، اختار إنك تعمله بنفسك. من قايمة الأوامر افتح {bar("Automation")} واضغط {bar("Message")}.</>)],
    [word ? L(<>In {bar("Message Contains")}, paste this word. Leave the sender as it is.</>, <>في {bar("Message Contains")} الصق الكلمة دي. وسيب المرسل زي ما هو.</>)
      : L(<>In {bar("Message Contains")}, type a word your bank writes in every payment message. Try a message above and the word shows here.</>, <>في {bar("Message Contains")} اكتب كلمة البنك بيكتبها في كل رسالة دفع. جرّب رسالة فوق والكلمة هتظهر هنا.</>), copyWord],
    old ? [L(<>Choose {bar("Run Immediately")}, tap {bar("Next")}, then start a new, empty shortcut.</>, <>اختار {bar("Run Immediately")}، اضغط {bar("Next")}، وابدأ اختصار جديد فاضي.</>)]
      : [L(<>If it offers {bar("Run Immediately")}, choose it, so it never stops to ask you.</>, <>لو ظهرلك {bar("Run Immediately")} اختاره، علشان مايسألكش كل مرة.</>)],
    [L(<>Add the action {bar("Get Contents of URL")}, and paste your address in its URL.</>, <>ضيف أمر {bar("Get Contents of URL")}، والصق عنوانك في خانة الـ URL.</>),
      address ? <CopyBtn value={address}>{L("Copy my address", "انسخ عنواني")}</CopyBtn> : <button onClick={onNewKey} className="text-[15px] font-semibold active:opacity-60" style={{ minHeight: 44, color: t.lux ? t.blue : t.ink }}>{L("Make my address", "اعمل عنواني")}</button>],
    [L(<>Tap the small arrow next to it. {bar("Method")}: {bar("POST")}. {bar("Request Body")}: {bar("JSON")}.</>, <>اضغط السهم الصغير جنبه. {bar("Method")}: {bar("POST")}. {bar("Request Body")}: {bar("JSON")}.</>)],
    [L(<>Tap {bar("Add new field")}, then {bar("Text")}. Its key is {bar("text")}, and its value is the message: pick {bar("Shortcut Input")} (iOS 27 may call it {bar("Message")}).</>, <>اضغط {bar("Add new field")} وبعدها {bar("Text")}. في الـ Key اكتب {bar("text")}، وفي القيمة اختار الرسالة: {bar("Shortcut Input")} (ممكن اسمها {bar("Message")} في iOS 27).</>)],
    [L("Save it. It starts with your next payment. To test it now, ask someone to send you the message you pasted above.", "احفظه. هيشتغل من أول عملية جاية. ولو عايز تجربه دلوقتي، خلي حد يبعتلك نفس الرسالة اللي لصقتها فوق.")],
  ];
  return (
    <>
      <div className="mt-4"><SelectPills options={[{ id: "new", label: "iOS 27" }, { id: "old", label: L("iOS 26 or older", "iOS 26 أو أقدم") }]} value={ios} onChange={setIos} /></div>
      <ol className="mt-2">{steps.map(([say, act], i) => (
        <li key={i} className="flex gap-4 text-[15px]" style={{ padding: `14px 0 ${act ? 4 : 14}px`, lineHeight: "23px", borderBottom: i === steps.length - 1 ? "none" : `1px solid ${t.line}` }}>
          <span className="shrink-0 text-end" style={{ width: 12, color: t.textSoft }}><Num>{i + 1}</Num></span><div className="min-w-0 flex-1" style={{ color: t.text, fontWeight: 400 }}>{say}{act && <div>{act}</div>}</div>
        </li>))}</ol>
      {words.length > 1 && <Text top={6}>{L(<>Do the same for your other word: {words.slice(0, -1).map((w, i) => <bdi key={w}>{i ? ", " : ""}{w}</bdi>)}.</>, <>واعمل نفس الحاجة للكلمة التانية: {words.slice(0, -1).map((w, i) => <bdi key={w}>{i ? "، " : ""}{w}</bdi>)}.</>)}</Text>}
    </>
  );
}

export default function BankScreen({ state, onKey, onNewKey, onSeen, onOpenTx, onNav, pushOn, onPush }) {
  const t = useTheme(), made = madeByBank(state), at = lastMessage(state), fresh = state.meta.extras?.bankRead || "";
  const [since] = useState(fresh); // what was new when you opened the page stays marked
  const [key, setKey] = useState(null), [asking, setAsking] = useState(false), [setup, setSetup] = useState(!made.length);
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [read, setRead] = useState(null), [wrong, setWrong] = useState(""), [words, setWords] = useState([]);
  useEffect(() => { onKey().then(setKey).catch(() => { /* offline */ }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const newest = made[0]?.at || "";
  useEffect(() => { if (newest > fresh) onSeen(); }, [newest]); // eslint-disable-line react-hooks/exhaustive-deps

  const tryIt = async () => {
    setBusy(true); setWrong(""); setRead(null);
    try { const r = await tryMessage(text.trim()); setRead(r); if (r.phrase) setWords((w) => [...w.filter((x) => x !== r.phrase), r.phrase]); }
    catch (e) { setWrong(e.message); } finally { setBusy(false); }
  };
  const when = (iso) => { const d = new Date(iso), day = d.toLocaleDateString("en-CA"), time = d.toLocaleTimeString(dateLocale(), { hour: "numeric", minute: "2-digit" }); return day === todayISO() ? L(`today at ${time}`, `النهارده ${time}`) : L(`on ${fmtDate(day)} at ${time}`, `يوم ${fmtDate(day)} ${time}`); };
  const row = ({ tx, at: came }, i) => {
    const cat = tx.type === "transfer" ? L(`to ${nameOf(state, tx.toAccountId)}`, `لـ ${nameOf(state, tx.toAccountId)}`) : tx.categoryId ? categoryPath(state.categories, tx.categoryId).split(" › ").pop() : L("Tap to say what it was", "اضغط واكتب كانت على إيه");
    return (
      <button key={tx.id} onClick={() => onOpenTx(tx)} className="w-full flex items-start justify-between gap-4 text-start active:opacity-60" style={{ padding: "12px 0", borderTop: i ? `1px solid ${t.line}` : "none" }}>
        <span className="min-w-0"><span className="flex items-center gap-2 text-[15.5px]"><bdi className="truncate">{plainNote(tx)}</bdi>{came > since && <span className="shrink-0 rounded-full" role="img" aria-label={L("New", "جديد")} style={{ width: 7, height: 7, background: t.lux ? t.blue : t.ink }} />}</span>
          <span className="block text-[13px] truncate" style={{ marginTop: 2, color: tx.categoryId || tx.type === "transfer" ? t.textSoft : t.lux ? t.blue : t.ink }}><bdi>{cat}</bdi>{L(", ", "، ")}<bdi>{nameOf(state, tx.accountId)}</bdi>{L(", ", "، ")}{fmtDate(tx.date)}</span></span>
        <span className="shrink-0 text-[15.5px]" style={{ color: tx.type === "income" ? t.green : t.text }}>{amount(state, tx)}</span>
      </button>
    );
  };

  return (
    <Screen>
      <div className="l-head px-4 pt-6" data-no-tr><h1 className="l-title text-[20px] font-medium">{L("Bank messages", "رسايل البنك")}</h1></div>
      <div className="px-4 pb-6" data-no-tr>
        <Text top={8}>{at ? L(`The last one came ${when(at)}.`, `آخر رسالة وصلت ${when(at)}.`) : L("When your bank texts you about a payment, it’s saved here by itself.", "البنك يبعتلك رسالة بعملية، فتتسجل هنا لوحدها.")}</Text>
        {!at && key && <Text top={4}>{L("Waiting for the first message.", "مستني أول رسالة.")}</Text>}
        {made.length > 0 && <><Head>{L("What came in", "اللي وصل")}</Head>{made.slice(0, 12).map(row)}
          {made.length > 12 && <button onClick={() => onNav("transactions")} className="w-full flex items-center justify-between text-[14.5px]" style={{ minHeight: 48, color: t.textSoft, borderTop: `1px solid ${t.line}` }}>{L("All activity", "كل المعاملات")}<Go /></button>}</>}
        {pushSupported() && !pushOn && <div className="mt-7"><Text top={0}>{L("Turn on notifications to see each one as it’s saved.", "شغّل الإشعارات علشان تشوف كل واحدة وهي بتتسجل.")}</Text><div className="mt-3"><GhostButton onClick={onPush}>{L("Turn on notifications", "شغّل الإشعارات")}</GhostButton></div></div>}

        {!setup ? <div className="mt-9" style={{ borderTop: `1px solid ${t.line}`, borderBottom: `1px solid ${t.line}` }}><button onClick={() => setSetup(true)} className="w-full flex items-center justify-between text-start text-[15px] active:opacity-60" style={{ minHeight: 52 }}>{L("Set up another bank", "ضيف بنك تاني")}<Go color={t.textSoft} /></button></div> : <>
          <Head>{L("Try a message", "جرّب رسالة")}</Head>
          <Text>{L("Copy a payment message from your bank and paste it here. You’ll see how it would be saved. Nothing is saved from here.", "انسخ رسالة دفع من البنك والصقها هنا، وهتشوف هتتسجل إزاي. مفيش حاجة بتتسجل من هنا.")}</Text>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} dir="auto" aria-label={L("Your bank’s message", "رسالة البنك")} placeholder={L("Paste it here", "الصقها هنا")}
            className="mt-4 w-full text-[16px] outline-none resize-none" style={{ padding: "12px 14px", lineHeight: "24px", borderRadius: 12, background: t.lux ? "transparent" : t.card, color: t.text, border: `1px solid ${t.lineStrong}` }} />
          <div className="mt-3"><PrimaryButton full disabled={busy || text.trim().length < 6} onClick={tryIt}>{busy ? <Loader2 size={18} className="animate-spin" /> : L("Read it", "اقراها")}</PrimaryButton></div>
          {wrong && <p role="alert" className="mt-4 text-[14.5px]" style={{ color: t.red, lineHeight: "22px" }}>{wrong}</p>}
          {read && <div className="mt-6" aria-live="polite">
            {read.skipped ? <p className="text-[15px]" style={{ lineHeight: "23px" }}>{L("This one isn’t a payment, so it would be skipped.", "دي مش عملية دفع، فمش هتتسجل.")}</p> : <>
              <p className="text-[15px]" style={{ lineHeight: "23px" }}>{read.there ? L("This payment is already in the app, so it wouldn’t be added again.", "العملية دي متسجلة عندك، فمش هتتضاف تاني.") : read.bill ? L(<>It pays <bdi>{read.bill}</bdi>, so that bill would be marked paid.</>, <>دي بتدفع <bdi>{read.bill}</bdi>، فهيتعلّم عليها إنها اتدفعت.</>) : L("It would be saved like this:", "هتتسجل كده:")}</p>
              <div className="mt-3" style={{ borderTop: `1px solid ${t.lineStrong}` }}>
                <Fact label={read.type === "income" ? L("Money in", "دخل") : read.type === "transfer" ? L("Moved", "تحويل") : L("Paid", "اتدفع")}><Num>{fmtNum(read.amount)} {read.currency}</Num></Fact>
                {read.name && <Fact label={read.type === "income" ? L("From", "من") : L("To", "لـ")}><bdi>{read.name}</bdi></Fact>}
                {read.type !== "transfer" && <Fact label={L("Category", "الفئة")}>{read.category ? <bdi>{read.category.split(" › ").pop()}</bdi> : L("It will ask you", "هيسألك")}</Fact>}
                <Fact label={L("Account", "الحساب")}><bdi>{read.account}</bdi>{read.to && <>{L(" to ", " لـ ")}<bdi>{read.to}</bdi></>}</Fact>
                <Fact label={L("Day", "اليوم")} last>{fmtDate(read.date, { day: "numeric", month: "long" })}</Fact>
              </div></>}
          </div>}
          <Head>{L("On your iPhone, once", "على الآيفون، مرة واحدة")}</Head>
          <Steps words={words} address={key ? `${window.location.origin}/api/quick-add?key=${key}` : ""} onNewKey={async () => setKey(await onNewKey())} />
        </>}

        <Head>{L("How it works", "بيشتغل إزاي")}</Head>
        {[L("Codes, offers and declined payments are skipped.", "الأكواد والعروض والعمليات المرفوضة مابتتسجلش."),
          L("A payment you already typed isn’t added twice.", "العملية اللي كتبتها بنفسك مابتتضافش مرتين."),
          L("A bill it pays is marked paid.", "لو بتدفع فاتورة من المتكرر، بيتعلّم عليها إنها اتدفعت."),
          L("Wrong account? Correct it once, and that card is remembered.", "الحساب غلط؟ عدّله مرة واحدة، والكارت ده هيتحفظ."),
          L("An AI reads the message on your app’s server. The message itself isn’t kept.", "الرسالة بيقراها ذكاء اصطناعي على سيرفر الأبلكيشن، وبعدها مابتتحفظش.")]
          .map((s, i, all) => <p key={i} className="text-[14.5px]" style={{ padding: "11px 0", lineHeight: "22px", borderBottom: i === all.length - 1 ? "none" : `1px solid ${t.line}` }}>{s}</p>)}
        {key && <button onClick={() => setAsking(true)} className="mt-3 text-[14.5px] active:opacity-60" style={{ minHeight: 44, color: t.textSoft, textDecoration: "underline", textUnderlineOffset: 3, textDecorationThickness: 1 }}>{L("Make a new address", "اعمل عنوان جديد")}</button>}
      </div>
      <ConfirmDialog open={asking} danger={false} title={L("Make a new address?", "تعمل عنوان جديد؟")} confirmLabel={L("Make it", "اعمله")} message={L("The old one stops working, in the shortcut and in the iPhone widget. Do this if someone else got it.", "القديم هيقف، في الاختصار وفي ويدجت الآيفون. اعمل كده لو حد تاني عرفه.")}
        onCancel={() => setAsking(false)} onConfirm={async () => { setAsking(false); setKey(await onNewKey()); }} />
    </Screen>
  );
}
