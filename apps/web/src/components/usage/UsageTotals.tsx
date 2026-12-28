/** The period in figures: what kind of tokens they were, and what the cache saved. */
import { compact, percent, usd } from "./format";
import type { UsageFigures } from "./usageModel";

function Figure({ label, value, hint }: { readonly label: string; readonly value: string; readonly hint?: string | undefined }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5" title={hint}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-base font-medium tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

export function UsageTotals({ figures }: { readonly figures: UsageFigures }) {
  const saved = figures.savedUsd === null ? "—" : usd(figures.savedUsd);
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-foreground">Totals</h2>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 py-1 md:grid-cols-5">
        <Figure label="Processed tokens" value={compact.format(figures.tokens)} />
        <Figure label="Cached input" value={compact.format(figures.cacheRead)} />
        <Figure label="Uncached input" value={compact.format(figures.input + figures.cacheWrite)} />
        <Figure label="Output" value={compact.format(figures.output)} />
        <Figure hint="What reading from the cache saved over sending those tokens again, at API prices" label="Cache savings" value={saved} />
      </dl>
    </section>
  );
}

/** Shades of the text colour, so the kinds of token never look like an agent's own colour. */
const ink = (strength: number) => `color-mix(in oklab, var(--foreground) ${strength}%, var(--background))`;

export function TokenTypes({ figures }: { readonly figures: UsageFigures }) {
  const kinds = [
    { label: "Cached input", value: figures.cacheRead, color: ink(30) },
    { label: "Uncached input", value: figures.input, color: ink(55) },
    { label: "Cache writes", value: figures.cacheWrite, color: ink(75) },
    { label: "Output", value: figures.output, color: ink(100) },
  ].filter((kind) => kind.value > 0);
  if (kinds.length === 0) return null;
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-sm font-medium text-foreground">Tokens by type</h2>
      <div aria-hidden className="flex h-2 gap-0.5">
        {kinds.map((kind) => (
          <div
            className="h-full min-w-1 rounded-[2px] first:rounded-l-full last:rounded-r-full"
            key={kind.label}
            style={{ flex: `${(kind.value / figures.tokens) * 100} 1 0`, backgroundColor: kind.color }}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {kinds.map((kind) => (
          <li className="flex items-center gap-1.5" key={kind.label}>
            <span aria-hidden className="size-2 rounded-[2px]" style={{ backgroundColor: kind.color }} />
            <span className="text-muted-foreground">{kind.label}</span>
            <span className="tabular-nums text-foreground">{compact.format(kind.value)}</span>
            <span className="tabular-nums text-muted-foreground">{percent(kind.value / figures.tokens)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
