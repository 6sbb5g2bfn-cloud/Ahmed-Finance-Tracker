import { Users, CalendarRange, Hourglass, FileText, Trophy, Sparkles, Moon, Wallet, Gem, Repeat, CreditCard, Target, ShieldCheck, SlidersHorizontal, TrendingUp, FileUp, PieChart as PieIcon, Settings as SettingsIcon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { Sheet } from "./ui";
import { IconBadge } from "./ui";

export default function MoreSheet({ open, onClose, onNav }) {
  const t = useTheme();
  const items = [
    { id: "household", label: "مصروف البيت", icon: Users, desc: "What the home money is spent on, as it's recorded" },
    { id: "payday", label: "Payday plan", icon: CalendarRange, desc: "Split the salary into its parts in one tap" },
    { id: "freedom", label: "Freedom timeline", icon: Hourglass, desc: "When each commitment ends, and what it frees" },
    { id: "report", label: "Monthly report", icon: FileText, desc: "Last month on two pages — save as PDF or share" },
    { id: "emergency", label: "Emergency fund", icon: ShieldCheck, desc: "Your safety net & how long it lasts" },
    { id: "whatif", label: "What if…", icon: SlidersHorizontal, desc: "Try cuts and savings, see the effect" },
    { id: "fx", label: "Rate watch", icon: TrendingUp, desc: "Your salary's currency, alerts & transfers" },
    { id: "subscriptions", label: "Subscriptions", icon: Repeat, desc: "Found from payments that repeat" },
    { id: "import", label: "Import a statement", icon: FileUp, desc: "Add a bank statement in one go" },
    { id: "achievements", label: "Achievements", icon: Trophy, desc: "Streaks and badges" },
    { id: "wrapped", label: "Monthly recap", icon: Sparkles, desc: "Last month, as a story" },
    { id: "zakat", label: "Zakat", icon: Moon, desc: "Yearly zakat, worked out your way" },
    { id: "accounts", label: "Accounts", icon: Wallet, desc: "Balances across banks, cash & cards" },
    { id: "debts", label: "Installments & debts", icon: CreditCard, desc: "Payment plans & money owed" },
    { id: "assets", label: "Assets", icon: Gem, desc: "Gold, property, stocks & other holdings" },
    { id: "recurring", label: "Recurring & bills", icon: Repeat, desc: "Subscriptions & fixed commitments" },
    { id: "reports", label: "Reports", icon: PieIcon, desc: "Trends & category breakdowns" },
    { id: "settings", label: "Settings", icon: SettingsIcon, desc: "Currency, categories, data" },
    { id: "goals", label: "Savings goals", icon: Target, desc: "Targets & progress" },
    { id: "budgets", label: "Budgets", icon: PieIcon, desc: "Spending limits by category" },
  ];
  return (
    <Sheet open={open} onClose={onClose} title="More">
      <div className="flex flex-col gap-2 pb-2">
        {items.map((it) => {
          const Icon = it.icon;
          return (
            <button key={it.id} onClick={() => { onNav(it.id); onClose(); }} className="flex items-center gap-3 p-3 rounded-2xl text-left active:opacity-70" style={{ background: t.card, border: `1px solid ${t.line}` }}>
              <IconBadge bg={t.bgAlt} size={40}><Icon size={18} color={t.text} strokeWidth={1.7} /></IconBadge>
              <div>
                <div className="text-[14px] font-medium">{it.label}</div>
                <div className="text-[12px]" style={{ color: t.textSoft }}>{it.desc}</div>
              </div>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
