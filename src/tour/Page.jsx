import { X } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { Drawing } from "../components/Backdrop";
import { IconBtn } from "../components/Ledger";
import { FONT_UI } from "../lib/constants";
import { L } from "../lib/i18n";

/* A page of its own, over everything: the welcome, the tour's list of parts, and its end. */
export function Page({ children, onClose, title }) {
  const t = useTheme();
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="tour-title" className="fixed inset-0 z-[90] overflow-y-auto" data-no-tr style={{ background: t.sky || t.bg, color: t.text, fontFamily: FONT_UI }}>
      {t.mist && <span className="fixed inset-0" aria-hidden="true"><Drawing id={t.drawing} color={t.web} weight={1.3} /></span>}
      <div className="relative mx-auto flex flex-col" style={{ maxWidth: 480, minHeight: "100%", padding: "calc(env(safe-area-inset-top) + 8px) 20px calc(env(safe-area-inset-bottom) + 20px)" }}>
        <div className="flex items-center justify-between" style={{ marginInlineEnd: -12, minHeight: 48 }}>{title ? <h1 id="tour-title" style={{ fontSize: 28, lineHeight: "36px", fontWeight: 400 }}>{title}</h1> : <span />}{onClose && <IconBtn label={L("Close the tour", "اقفل الجولة")} onClick={onClose}><X size={24} /></IconBtn>}</div>
        {children}
      </div>
    </div>);
}
export const Main = ({ on, children }) => { const t = useTheme(); return <button onClick={on} className="l-btn w-full active:opacity-80" style={{ minHeight: 52, background: t.ink, color: "#fff" }}>{children}</button>; };
export const Quiet = ({ on, children }) => { const t = useTheme(); return <button onClick={on} className="w-full active:opacity-60" style={{ minHeight: 50, fontSize: 15, color: t.textSoft }}>{children}</button>; };
