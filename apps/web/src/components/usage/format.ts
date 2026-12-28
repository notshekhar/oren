/** How Usage writes money and counts. */
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
export const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** Small spend keeps its cents' fractions, so a cheap day doesn't read as free. */
export function usd(amount: number): string {
  return amount > 0 && amount < 1 ? `$${amount.toFixed(3)}` : dollars.format(amount);
}

const wholePercent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });

/** A part of a whole; one too small to round to 1% says so instead of "0%". */
export function percent(share: number): string {
  return share > 0 && share < 0.01 ? "<1%" : wholePercent.format(share);
}

/** A local day (`YYYY-MM-DD`) or an hour's start, as the chart and tables name it. */
export function stretchLabel(stretch: string | number): string {
  if (typeof stretch === "number") return new Date(stretch).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const [year, month, day] = stretch.split("-").map(Number);
  return new Date(year!, month! - 1, day).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
