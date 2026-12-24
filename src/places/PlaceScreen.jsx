import { useMemo, useState } from "react";
import { isMoneyHidden, thisMonthKey } from "../lib/utils";
import { billsPlace, moneyPlace, spentPlace } from "./data";
import { Place } from "./Statement";

/* My money, This month and Bills. `go` takes you to a page, or opens a sheet (the ids with a +). */
export default function PlaceScreen({ id, start, month, state, fxRates, go }) {
  const [k, setK] = useState(month || thisMonthKey()), hidden = isMoneyHidden();
  const p = useMemo(() => (id === "money" ? moneyPlace(state, fxRates, go) : id === "bills" ? billsPlace(state, fxRates, go) : spentPlace(state, fxRates, (to, x) => (to === "=month" ? setK(x.key) : go(to, x)), k)), [id, state, fxRates, k, hidden]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Place p={p} k={id === "spent" ? k : null} setK={setK} start={start} />;
}
