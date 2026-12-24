import { useLayoutEffect, useRef, useState } from "react";
import { isLux } from "../lib/appearance";
import { standFor } from "../lib/db";
import { L, setLang } from "../lib/i18n";
import { isMoneyHidden, setMoneyHidden } from "../lib/utils";
import { SAMPLE, sampleTables } from "./sample";
import { standIn } from "./store";
import Tour from "./Tour";

/* Where the tour happens: the whole app, opened on an example (sample.js) that lives in memory
   (store.js). Leaving puts the real database back before your own pages open again. */
export default function TourRoom({ App, appearance, dark, currency, speech, seen, first, onLeave }) {
  const [open, setOpen] = useState(false), hidden = useRef(false);
  useLayoutEffect(() => {
    setLang(appearance.lang === "ar" ? "ar" : "en");
    // the older looks keep their older pages, so the tour is on paper for them
    standFor(standIn(sampleTables({ currency, speech, appearance: isLux(appearance) ? appearance : { ...appearance, theme: "ledger" }, dark })));
    hidden.current = isMoneyHidden(); // hidden amounts would hide the example's too
    setMoneyHidden(false, false);
    setOpen(true);
    return () => { standFor(null); setMoneyHidden(hidden.current, false); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const leave = (end) => { setMoneyHidden(hidden.current, false); onLeave(end); };
  return open ? <App userId={SAMPLE} userEmail={L("you@example.com", "you@example.com")} guide={(app) => <Tour {...app} first={first} seen={seen} currency={currency} onLeave={leave} />} /> : null;
}
