import { Home, Receipt, Plus, Gem, Menu, GalleryVerticalEnd } from "lucide-react";
import { L } from "../lib/i18n";
import { useTheme } from "../context/ThemeContext";
import { Coin } from "./Ledger";

/* The ledger look draws its own four signs, in the same fine line as the seals. */
const SIGNS = {
  dashboard: "M3 20.5H21M4.5 20.5V10.6L12 4.2l7.5 6.4v9.9M8.3 20.5v-7.6L12 9.7l3.7 3.2v7.6",
  transactions: "M4 6.5h9.5M17 6.5h3M4 12h7M15.5 12H20M4 17.5h10.5M18 17.5h2",
  funds: "M4 11.4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7.1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM5.3 9.5V8.2a2 2 0 0 1 2-2h9.4a2 2 0 0 1 2 2v1.3M6.9 6.3v-.9a1.9 1.9 0 0 1 1.9-1.9h6.4a1.9 1.9 0 0 1 1.9 1.9v.9",
  menu: "M4 8.5H20M4 15.5H20",
};
SIGNS.wealth = SIGNS.funds;

// Pots get the fourth place once you have some; Wealth is then in the menu, and behind the net worth card.
export default function BottomNav({ active, onNav, onAdd, pots }) {
  const t = useTheme();
  const items = [
    { id: "dashboard", label: L("Home", "الرئيسية"), icon: Home },
    { id: "transactions", label: L("Activity", "المعاملات"), icon: Receipt },
    null,
    pots ? { id: "funds", label: L("Pots", "الصناديق"), icon: GalleryVerticalEnd } : { id: "wealth", label: t.lux ? L("Net worth", "صافي الثروة") : L("Wealth", "الثروة"), icon: Gem },
    { id: "menu", label: L("Menu", "القائمة"), icon: Menu },
  ];
  if (t.lux) return (
    <nav className="fixed left-0 right-0 bottom-0 z-40 grid grid-cols-5" data-no-tr style={t.mist
      ? { maxWidth: 456, margin: "0 auto", left: 12, right: 12, bottom: "max(10px, calc(env(safe-area-inset-bottom) - 8px))", borderRadius: 26, background: t.glass, border: `1px solid ${t.glassEdge}`, backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", boxShadow: "0 10px 30px -12px rgba(23,35,43,.35)" }
      : { maxWidth: 480, margin: "0 auto", background: t.bg, borderTop: `1px solid ${t.line}`, paddingBottom: "env(safe-area-inset-bottom)" }}>
      {items.map((it) => {
        if (!it) return <button key="add" data-tour="add" onClick={onAdd} aria-label={L("Add transaction or scan a receipt", "إضافة معاملة أو تصوير فاتورة")} className="l-keep flex items-center justify-center active:opacity-70" style={{ height: 66 }}><Coin ink={t.dark ? t.text : t.ink} paper={t.bg} size={54} /></button>;
        const on = active === it.id;
        return (
          <button key={it.id} data-tour={`nav-${it.id}`} onClick={() => onNav(it.id)} aria-current={on ? "page" : undefined} className="flex flex-col items-center justify-center active:opacity-60" style={{ height: 66, gap: 5, color: on ? t.text : t.textFaint }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 1.6 : 1.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={SIGNS[it.id]} /></svg>
            <span className="text-[11.5px]" style={{ lineHeight: "14px", fontWeight: on ? 500 : 400 }}>{it.label}</span>
          </button>
        );
      })}
    </nav>
  );
  return (
    <div className="fixed left-0 right-0 bottom-0 z-40 px-3" data-no-tr style={{ maxWidth: 480, margin: "0 auto", paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
      <div className="flex items-center justify-around px-2 rounded-[24px]" style={{ height: 66, background: `color-mix(in srgb, ${t.navBg || t.card} 72%, transparent)`, backdropFilter: "blur(18px) saturate(180%)", WebkitBackdropFilter: "blur(18px) saturate(180%)", boxShadow: "0 6px 24px rgba(27,29,42,0.14)", border: `1px solid color-mix(in srgb, ${t.line} 70%, transparent)` }}>
        {items.map((it) => {
          if (!it) {
            return (
              <button key="add" data-tour="add" onClick={onAdd} aria-label={L("Add transaction or scan a receipt", "إضافة معاملة أو تصوير فاتورة")} className="flex items-center justify-center rounded-full active:opacity-80"
                style={{ width: 52, height: 52, background: t.ink, boxShadow: "0 6px 16px rgba(0,0,0,0.22)" }}>
                <Plus size={24} color="#FFFFFF" strokeWidth={2.3} />
              </button>
            );
          }
          const Icon = it.icon;
          const isActive = active === it.id;
          const color = isActive ? t.ink : t.textFaint;
          return (
            <button key={it.id} data-tour={`nav-${it.id}`} onClick={() => onNav(it.id)} className="flex flex-col items-center gap-1 px-2 py-1.5 active:opacity-70">
              <Icon size={20} color={color} strokeWidth={isActive ? 2.2 : 1.8} />
              <span className="text-[10.5px]" style={{ color, fontWeight: isActive ? 700 : 500 }}>{it.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
