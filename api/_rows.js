/* The database hands out 1,000 rows at most each time it's asked. This keeps asking until it
   has them all. `ask(opt)` builds the query, sorted by something unique (an id last).
   (A file that starts with _ is shared code, not an address.) */
const PAGE = 1000;
export async function every(ask) {
  const first = await ask({ count: "exact" }).range(0, PAGE - 1);
  if (first.error) return first;
  const out = first.data;
  while (first.count > out.length) {
    const next = await ask({}).range(out.length, out.length + PAGE - 1);
    if (next.error) return next;
    if (!next.data.length) break;
    out.push(...next.data);
  }
  return { data: out, error: null };
}
