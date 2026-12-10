import { Sparkles, Receipt, Trophy, Flame, ScanLine, Target, PiggyBank, Shield, ShieldCheck, Moon, HandCoins, Lock } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { FONT_DISPLAY, FONT_NUM, NUM_WEIGHT } from "../lib/constants";
import { Screen, SectionTitle, Card, ProgressBar } from "../components/ui";
import { achievements, streaks } from "../lib/achievements";

export const BADGE_ICONS = { Sparkles, Receipt, Trophy, Flame, ScanLine, Target, PiggyBank, Shield, ShieldCheck, Moon, HandCoins };

export default function AchievementsScreen({ state, fxRates }) {
  const t = useTheme();
  const st = streaks(state);
  const list = achievements(state, fxRates);
  const earned = list.filter((a) => a.earned).length;
  return (
    <Screen>
      <div className="px-4 pt-6"><div className="text-[20px] font-medium" style={{ fontFamily: FONT_DISPLAY }}>Achievements</div></div>
      <div className="px-4 mt-3">
        <div className="rounded-[26px] p-5 flex items-center justify-between" style={{ background: t.hero, color: t.heroText }}>
          <div>
            <div className="text-[13px] opacity-80">Logging streak</div>
            <div className="flex items-baseline gap-2 mt-0.5"><span style={{ fontFamily: FONT_NUM, fontWeight: NUM_WEIGHT, fontSize: 52, lineHeight: 1 }}>{st.current}</span><span className="text-[15px] opacity-80">day{st.current === 1 ? "" : "s"}</span></div>
            <div className="text-[12px] opacity-80 mt-1">Best {st.best} · {st.loggedToday ? "today's logged" : "log something today to keep it"}</div>
          </div>
          <Flame size={54} strokeWidth={1.4} style={{ opacity: st.current ? 1 : 0.4 }} />
        </div>
      </div>
      <SectionTitle right={<span className="text-[12px]" style={{ color: t.textSoft }}>{earned} of {list.length}</span>}>Badges</SectionTitle>
      <div className="px-4 grid grid-cols-2 gap-3 pb-6">
        {list.map((a) => {
          const Icon = BADGE_ICONS[a.icon] || Sparkles;
          return (
            <Card key={a.id} className="p-4">
              <div className="rounded-2xl flex items-center justify-center" style={{ width: 44, height: 44, background: a.earned ? t.ink : t.bgAlt }}>
                {a.earned ? <Icon size={22} color="#fff" /> : <Lock size={18} color={t.textFaint} />}
              </div>
              <div className="text-[14px] font-semibold mt-2.5" style={{ color: a.earned ? t.text : t.textSoft }}>{a.title}</div>
              <div className="text-[11.5px] mt-0.5 leading-snug" style={{ color: t.textSoft }}>{a.text}</div>
              {!a.earned && <div className="mt-2"><ProgressBar pct={a.progress * 100} height={5} /></div>}
            </Card>
          );
        })}
      </div>
    </Screen>
  );
}
