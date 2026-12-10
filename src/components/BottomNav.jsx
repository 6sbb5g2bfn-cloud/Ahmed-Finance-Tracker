import { Home, Receipt, Plus, Repeat, Menu } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

export default function BottomNav({ active, onNav, onAdd, onMore }) {
  const t = useTheme();
  const items = [
    { id: "dashboard", label: "Home", icon: Home },
    { id: "transactions", label: "Activity", icon: Receipt },
    null,
    { id: "recurring", label: "Recurring", icon: Repeat },
    { id: "more", label: "More", icon: Menu },
  ];
  return (
    <div className="fixed left-0 right-0 bottom-0 z-40 px-3" style={{ maxWidth: 480, margin: "0 auto", paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
      <div className="flex items-center justify-around px-2 rounded-[24px]" style={{ height: 66, background: `color-mix(in srgb, ${t.navBg || t.card} 72%, transparent)`, backdropFilter: "blur(18px) saturate(180%)", WebkitBackdropFilter: "blur(18px) saturate(180%)", boxShadow: "0 6px 24px rgba(27,29,42,0.14)", border: `1px solid color-mix(in srgb, ${t.line} 70%, transparent)` }}>
        {items.map((it) => {
          if (!it) {
            return (
              <button key="add" data-tour="add" onClick={onAdd} aria-label="Add transaction or scan a receipt" className="flex items-center justify-center rounded-full active:opacity-80"
                style={{ width: 52, height: 52, background: t.ink, boxShadow: "0 6px 16px rgba(0,0,0,0.22)" }}>
                <Plus size={24} color="#FFFFFF" strokeWidth={2.3} />
              </button>
            );
          }
          const Icon = it.icon;
          const isActive = it.id === "more" ? false : active === it.id;
          const color = isActive ? t.ink : t.textFaint;
          return (
            <button key={it.id} data-tour={`nav-${it.id}`} onClick={() => (it.id === "more" ? onMore() : onNav(it.id))} className="flex flex-col items-center gap-1 px-2 py-1.5 active:opacity-70">
              <Icon size={20} color={color} strokeWidth={isActive ? 2.2 : 1.8} />
              <span className="text-[10.5px]" style={{ color, fontWeight: isActive ? 700 : 500 }}>{it.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
