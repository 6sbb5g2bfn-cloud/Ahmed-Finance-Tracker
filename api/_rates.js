// How much of `to` one unit of `from` is worth today.
export async function fetchRate(from, to) {
  if (from === to) return 1;
  const tryFetch = async (url) => {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error("rate fetch failed");
    return resp.json();
  };
  let data;
  try {
    data = await tryFetch(`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${from.toLowerCase()}.json`);
  } catch (e) {
    data = await tryFetch(`https://latest.currency-api.pages.dev/v1/currencies/${from.toLowerCase()}.json`);
  }
  const rate = data[from.toLowerCase()] && data[from.toLowerCase()][to.toLowerCase()];
  if (rate == null) throw new Error(`No rate for ${from} -> ${to}`);
  return Number(rate);
}
