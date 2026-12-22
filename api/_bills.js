/* When a repeating bill falls due and how much of it is paid. The same rules as src/lib/utils.js,
   for database rows (snake_case). */

export function addMonthsISO(iso, n) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

export function generateOccurrences(item, rangeStartISO, rangeEndISO) {
  const dates = [];
  let cursor = new Date(item.start_date + "T00:00:00Z");
  const rangeStart = new Date(rangeStartISO + "T00:00:00Z");
  const rangeEnd = new Date(rangeEndISO + "T00:00:00Z");
  const end = item.end_date ? new Date(item.end_date + "T00:00:00Z") : null;
  let guard = 0;
  while (cursor <= rangeEnd && guard < 3000) {
    if (cursor >= rangeStart && (item.frequency === "once" || !end || cursor <= end)) dates.push(cursor.toISOString().slice(0, 10));
    if (item.frequency === "once") break;
    const nd = new Date(cursor);
    switch (item.frequency) {
      case "daily": nd.setUTCDate(nd.getUTCDate() + 1); break;
      case "weekly": nd.setUTCDate(nd.getUTCDate() + 7); break;
      case "quarterly": nd.setUTCMonth(nd.getUTCMonth() + 3); break;
      case "every4months": nd.setUTCMonth(nd.getUTCMonth() + 4); break;
      case "yearly": nd.setUTCFullYear(nd.getUTCFullYear() + 1); break;
      case "monthly":
      default: nd.setUTCMonth(nd.getUTCMonth() + 1); break;
    }
    cursor = nd;
    guard++;
    if (end && cursor > end) break;
  }
  return dates;
}

export function postedAmountForDate(postedDates, date) {
  let sum = 0;
  let fullyCoveredLegacy = false;
  for (const p of postedDates || []) {
    if (typeof p === "string") {
      if (p === date) fullyCoveredLegacy = true;
    } else if (p && p.date === date) {
      sum += Number(p.amount) || 0;
    }
  }
  return { sum, fullyCoveredLegacy };
}
