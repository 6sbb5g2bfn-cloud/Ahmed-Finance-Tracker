import { ChevronRight } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { isAr } from "../lib/i18n";
import { Seal } from "./Wallet";

export const Go = ({ size = 18, color }) => <ChevronRight size={size} color={color} className="shrink-0" style={isAr() ? { transform: "scaleX(-1)" } : undefined} />;

/* Something waiting for you, on the home page under the date: a seal, a few words, tap to open. */
export default function HomeLine({ seal, onClick, children }) {
  const t = useTheme();
  return (
    <div className="px-4 mt-3" data-no-tr>
      <button onClick={onClick} className="w-full flex items-center gap-3 text-start active:opacity-60"
        style={t.lux ? { minHeight: 56, borderTop: `1px solid ${t.lineStrong}`, borderBottom: `1px solid ${t.line}` } : { minHeight: 56, padding: "0 14px", borderRadius: 18, background: t.card, border: `1px solid ${t.cardBorder || t.line}`, boxShadow: t.cardShadow }}>
        <span className="shrink-0"><Seal kind={seal} color={t.ink} size={34} /></span>
        <span className="flex-1 min-w-0 text-[15.5px] truncate">{children}</span>
        <Go size={19} />
      </button>
    </div>
  );
}
