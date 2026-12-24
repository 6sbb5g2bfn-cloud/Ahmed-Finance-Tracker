/* The tour runs on an example, and this is where that example lives: a stand-in for the database, in
   memory. It answers the questions lib/db.js asks (nothing more), so every page of the app works on it
   as it does on yours, and nothing in it can reach your account. Closing the tour throws it away. */
const now = () => new Date().toISOString();
const same = (a, b) => (a ?? null) === (b ?? null);

export function standIn(tables) {
  const from = (name) => {
    let op = "select", rows = null, onConflict = "id", one = false, cut = null, max = null, count = false;
    const keep = [], sort = [];
    const run = () => {
      const all = (tables[name] = tables[name] || []);
      const hits = () => all.filter((r) => keep.every((ok) => ok(r)));
      let out;
      if (op === "insert" || op === "upsert") {
        const keys = onConflict.split(",");
        out = [rows].flat().map((r) => {
          const old = op === "upsert" ? all.find((x) => keys.every((k) => same(x[k], r[k]))) : null;
          if (old) return Object.assign(old, r);
          const made = { id: crypto.randomUUID(), created_at: now(), ...r };
          all.push(made);
          return made;
        });
      } else if (op === "update") { out = hits(); out.forEach((r) => Object.assign(r, rows)); }
      else if (op === "delete") {
        out = hits();
        const gone = new Set(out);
        const ids = new Set(out.map((r) => r.id));
        tables[name] = all.filter((r) => !gone.has(r) && !(r.fee_for && ids.has(r.fee_for))); // a fee goes with its payment
      } else out = hits();
      const total = out.length;
      if (sort.length) out = [...out].sort((a, b) => { for (const [k, up] of sort) { const x = a[k] ?? "", y = b[k] ?? ""; if (x !== y) return (x > y ? 1 : -1) * (up ? 1 : -1); } return 0; });
      if (cut) out = out.slice(cut[0], cut[1] + 1);
      if (max != null) out = out.slice(0, max);
      out = out.map((r) => ({ ...r }));
      if (one) return { data: out[0] || null, error: null };
      return { data: out, error: null, count: count ? total : null };
    };
    const q = {
      select: (_, opt) => { if (opt?.count) count = true; return q; },
      insert: (r) => { op = "insert"; rows = r; return q; },
      upsert: (r, opt) => { op = "upsert"; rows = r; onConflict = opt?.onConflict || "id"; return q; },
      update: (r) => { op = "update"; rows = r; return q; },
      delete: () => { op = "delete"; return q; },
      eq: (k, v) => { keep.push((r) => same(r[k], v)); return q; },
      in: (k, list) => { keep.push((r) => list.includes(r[k])); return q; },
      or: (text) => { // a.in.("x","y"),b.in.("x","y")
        const any = [...text.matchAll(/(\w+)\.in\.\(([^)]*)\)/g)].map(([, k, list]) => [k, list.split(",").map((x) => x.replace(/"/g, ""))]);
        keep.push((r) => any.some(([k, list]) => list.includes(r[k])));
        return q;
      },
      order: (k, opt) => { sort.push([k, opt?.ascending !== false]); return q; },
      range: (a, z) => { cut = [a, z]; return q; },
      limit: (n) => { max = n; return q; },
      single: () => { one = true; return q; },
      maybeSingle: () => { one = true; return q; },
      then: (ok, no) => Promise.resolve().then(run).then(ok, no),
    };
    return q;
  };
  const rpc = async (name, a) => {
    if (name === "send_to_shared") {
      const row = { id: crypto.randomUUID(), created_at: now(), user_id: tables.accounts.find((x) => x.id === a.p_account)?.user_id, type: "income", amount: a.p_amount, category_id: null, account_id: a.p_account, to_account_id: null, date: a.p_date, notes: a.p_note };
      tables.transactions.push(row);
      return { data: row.id, error: null };
    }
    if (name === "fix_shared_category") { const t = tables.transactions.find((x) => x.id === a.p_tx); if (t) t.category_id = a.p_category; }
    return { data: null, error: null };
  };
  const no = { message: "This is the example" };
  return { from, rpc, auth: { getSession: async () => ({ data: { session: null } }) }, storage: { from: () => ({ upload: async () => ({ data: null, error: no }), createSignedUrl: async () => ({ data: null, error: no }) }) } };
}
