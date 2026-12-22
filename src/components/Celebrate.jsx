import { useTheme } from "../context/ThemeContext";
import { BADGE_ICONS } from "../screens/Achievements";
import { Sparkles } from "lucide-react";
import { BadgeSeal } from "./Ledger";

const CONFETTI = ["#FAC775", "#9FE1CB", "#F4C0D1", "#B5D4F4", "#AFA9EC"];

/* A badge just earned: confetti and a card. */
export default function Celebrate({ badge, onClose, onView }) {
  const t = useTheme();
  const Icon = BADGE_ICONS[badge.icon] || Sparkles;
  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center px-6" style={{ background: "rgba(10,10,20,0.6)" }} onClick={onClose}>
      <style>{`@keyframes ml-fall2{to{transform:translateY(110vh) rotate(600deg);opacity:0}} @keyframes ml-pop{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.06)}100%{transform:scale(1);opacity:1}}`}</style>
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {!t.lux && Array.from({ length: 50 }).map((_, k) => {
          const s = 5 + ((k * 37) % 7);
          return <span key={k} style={{ position: "absolute", top: -14, left: `${(k * 53) % 100}%`, width: s, height: s * 1.6, borderRadius: 2, background: CONFETTI[k % 5],
            animation: `ml-fall2 ${1.8 + ((k * 13) % 14) / 10}s ${((k * 7) % 8) / 10}s ease-in forwards` }} />;
        })}
      </div>
      <div onClick={(e) => e.stopPropagation()} className="relative w-full rounded-[28px] p-6 text-center" style={{ maxWidth: 360, background: t.card, color: t.text, animation: "ml-pop .45s ease-out" }}>
        {t.lux ? <div className="flex justify-center"><BadgeSeal id={badge.id} size={132} /></div> : <div className="mx-auto rounded-[22px] flex items-center justify-center" style={{ width: 76, height: 76, background: t.ink }}><Icon size={36} color="#fff" /></div>}
        <div className="text-[12px] mt-4 font-semibold tracking-wide" style={{ color: t.lux ? t.textSoft : t.gold }}>{t.lux ? "New badge" : "NEW BADGE"}</div>
        <div className="text-[22px] font-bold mt-1">{badge.title}</div>
        <div className="text-[14px] mt-1" style={{ color: t.textSoft }}>{badge.text}</div>
        <div className="flex gap-2 mt-5">
          <button onClick={onView} className="flex-1 py-3 rounded-2xl text-[14px] font-medium" style={{ border: `1px solid ${t.line}` }}>All badges</button>
          <button onClick={onClose} className="flex-1 py-3 rounded-2xl text-[14px] font-semibold" style={{ background: t.ink, color: "#fff" }}>Nice</button>
        </div>
      </div>
    </div>
  );
}
