/** The sums the Usage page shows, worked out from the rows oren core sends. */
import type { UsageOverview, UsageRow } from "../../loop/usage";

export type UsageMetric = "cost" | "tokens";

export interface UsageFigures {
  readonly input: number;
  readonly cacheRead: number;
  readonly cacheWrite: number;
  readonly output: number;
  readonly tokens: number;
  /** Null when none of it could be priced. */
  readonly costUsd: number | null;
  readonly estimatedUsd: number;
  readonly unpricedTokens: number;
  /** Null when no model's cache price is known. */
  readonly savedUsd: number | null;
}

export const NO_USAGE: UsageFigures = {
  input: 0,
  cacheRead: 0,
  cacheWrite: 0,
  output: 0,
  tokens: 0,
  costUsd: null,
  estimatedUsd: 0,
  unpricedTokens: 0,
  savedUsd: null,
};

/** Adds two amounts either of which may be unknown; unknown only when both are. */
function addKnown(left: number | null, right: number | null): number | null {
  return left === null ? right : right === null ? left : left + right;
}

function add(sum: UsageFigures, row: UsageRow): UsageFigures {
  return {
    input: sum.input + row.input,
    cacheRead: sum.cacheRead + row.cacheRead,
    cacheWrite: sum.cacheWrite + row.cacheWrite,
    output: sum.output + row.output,
    tokens: sum.tokens + row.input + row.cacheRead + row.cacheWrite + row.output,
    costUsd: addKnown(sum.costUsd, row.costUsd),
    estimatedUsd: sum.estimatedUsd + row.estimatedUsd,
    unpricedTokens: sum.unpricedTokens + row.unpricedTokens,
    savedUsd: addKnown(sum.savedUsd, row.savedUsd),
  };
}

export function sumRows(rows: readonly UsageRow[]): UsageFigures {
  return rows.reduce(add, NO_USAGE);
}

export function metricOf(figures: UsageFigures, metric: UsageMetric): number {
  return metric === "cost" ? (figures.costUsd ?? 0) : figures.tokens;
}

function sumsBy<K>(rows: readonly UsageRow[], keyOf: (row: UsageRow) => K): Map<K, UsageFigures> {
  const sums = new Map<K, UsageFigures>();
  for (const row of rows) sums.set(keyOf(row), add(sums.get(keyOf(row)) ?? NO_USAGE, row));
  return sums;
}

export interface Ranked<T> {
  readonly item: T;
  readonly figures: UsageFigures;
  /** Its part of the period's total, 0–1. */
  readonly share: number;
}

/** Biggest first by the metric; tokens settle a tie, so unpriced agents still rank among themselves. */
function rank<T>(items: readonly { readonly item: T; readonly figures: UsageFigures }[], metric: UsageMetric): Ranked<T>[] {
  const total = items.reduce((sum, { figures }) => sum + metricOf(figures, metric), 0);
  return items
    .map((entry) => ({ ...entry, share: total > 0 ? metricOf(entry.figures, metric) / total : 0 }))
    .sort((a, b) => metricOf(b.figures, metric) - metricOf(a.figures, metric) || b.figures.tokens - a.figures.tokens);
}

export function rankAgents(overview: UsageOverview, rows: readonly UsageRow[], metric: UsageMetric) {
  const sums = sumsBy(rows, (row) => row.agent);
  return rank(
    overview.agents.flatMap((agent) => {
      const figures = sums.get(agent.id);
      return figures ? [{ item: agent, figures }] : [];
    }),
    metric,
  );
}

export interface UsedModel {
  readonly key: string;
  readonly agent: string;
  readonly name: string;
}

export function rankModels(rows: readonly UsageRow[], metric: UsageMetric): Ranked<UsedModel>[] {
  const keyOf = (row: UsageRow) => `${row.agent}/${row.model}`;
  const models = new Map(rows.map((row) => [keyOf(row), { key: keyOf(row), agent: row.agent, name: row.modelName }]));
  return rank(
    [...sumsBy(rows, keyOf)].map(([key, figures]) => ({ item: models.get(key)!, figures })),
    metric,
  );
}

export interface StretchUsage {
  readonly stretch: string | number;
  readonly byAgent: ReadonlyMap<string, UsageFigures>;
  readonly total: UsageFigures;
}

/** Every stretch of the period in order, the quiet ones too. */
export function byStretch(overview: UsageOverview, rows: readonly UsageRow[]): StretchUsage[] {
  const inStretch = new Map<number, UsageRow[]>();
  for (const row of rows) inStretch.set(row.stretch, [...(inStretch.get(row.stretch) ?? []), row]);
  return overview.stretches.map((stretch, index) => {
    const own = inStretch.get(index) ?? [];
    return { stretch, byAgent: sumsBy(own, (row) => row.agent), total: sumRows(own) };
  });
}
