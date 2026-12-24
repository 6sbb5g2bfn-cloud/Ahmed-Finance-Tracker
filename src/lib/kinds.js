/* Plain lists with no icons in them, so the server can load what uses them (api/_state.js). */

// One colour per top-level category, in order: chips, bars, charts.
export const BRIGHT_HUES = ["#FF8A3D", "#2EB8A6", "#F25C8A", "#F6B93B", "#5B4BDB", "#3BA3F6", "#8BC34A", "#B06CE0", "#EF6B4A", "#14A3A3", "#9AA0B8"];
// The ledger look uses the inks of the wallet cards instead.
export const INK_HUES = ["#B4694D", "#3F8577", "#B8698A", "#A98424", "#5D62A8", "#4F86A3", "#6F9A5E", "#8A6CB0", "#8C3B4A", "#2F5F73", "#B98F5A", "#4A7A4E", "#A0588F", "#5E7FB8", "#7A5C3A", "#5BA093", "#C2776B", "#7C8590"];
export const CATEGORY_HUES = [...BRIGHT_HUES];
export const NIGHT_HUES = ["#E0A088", "#7FC0B2", "#DBA0BB", "#D8B95C", "#A0A4DE", "#8FBFD8", "#A5C79A", "#BBA3DA", "#D08997", "#7FA9BC", "#D9B88C", "#8DBB91", "#CC95BF", "#9BB5E0", "#C0A07C", "#98CDC2", "#E0A69D", "#A3ACB8"]; // the same inks on a dark page

export const ASSET_KINDS = [
  { id: "gold", label: "Gold" },
  { id: "property", label: "Property" },
  { id: "stocks", label: "Stocks" },
  { id: "other", label: "Other" },
];
