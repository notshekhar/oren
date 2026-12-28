/** Cost or tokens over a period: the total, who it went to, how it moved, and what it was made of. */
import { InfoIcon } from "lucide-react";
import { useMemo } from "react";

import type { UsageOverview } from "../../loop/usage";
import { cn } from "../../lib/utils";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { agentColors } from "./agentColors";
import { AgentGlyph } from "./AgentGlyph";
import { compact, percent } from "./format";
import { Note } from "./Stat";
import { UsageBreakdown } from "./UsageBreakdown";
import { formatMetric, UsageChart } from "./UsageChart";
import {
  byStretch,
  metricOf,
  rankAgents,
  rankModels,
  sumRows,
  type Ranked,
  type UsageFigures,
  type UsageMetric,
  type UsedModel,
} from "./usageModel";
import { TokenTypes, UsageTotals } from "./UsageTotals";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Where the cost comes from: what the agents reported, what oren estimated, what has no price. */
function costNote(figures: UsageFigures, models: readonly Ranked<UsedModel>[]): string {
  const unpriced = models.filter(({ figures: own }) => own.unpricedTokens > 0).map(({ item }) => item.name);
  return [
    "Costs are the ones your agents report, at API prices. On a subscription you don't pay them on top.",
    figures.estimatedUsd > 0 ? `${formatMetric(figures.estimatedUsd, "cost")} is oren's estimate, for turns whose agent gave no cost.` : "",
    unpriced.length > 0 ? `No price is published for ${unpriced.join(", ")}, so its tokens are not in the total.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function Headline({ figures, metric, threads, note }: { figures: UsageFigures; metric: UsageMetric; threads: number; note: string }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-4xl font-semibold tracking-tight tabular-nums text-foreground">{formatMetric(metricOf(figures, metric), metric)}</p>
      <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        {plural(threads, "thread")}
        {metric === "cost" ? (
          <>
            {" · API prices"}
            <Tooltip>
              <TooltipTrigger render={<button aria-label="How this is worked out" className="inline-flex p-0.5" type="button" />}>
                <InfoIcon aria-hidden className="size-3" />
              </TooltipTrigger>
              <TooltipPopup className="max-w-72">{note}</TooltipPopup>
            </Tooltip>
          </>
        ) : null}
      </p>
    </div>
  );
}

function AgentRow({ ranked, color, metric, threads }: { ranked: ReturnType<typeof rankAgents>[number]; color: string | undefined; metric: UsageMetric; threads: number }) {
  const { item: agent, figures, share } = ranked;
  const unpriced = metric === "cost" && figures.costUsd === null;
  return (
    <div className="flex flex-col gap-1">
      <dl className="flex items-baseline justify-between gap-4">
        <dt className="flex min-w-0 items-center gap-2 text-sm text-foreground">
          <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
          <AgentGlyph agent={agent} />
          <span className="truncate">{agent.name}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{plural(threads, "thread")}</span>
        </dt>
        <dd className={cn("text-sm tabular-nums", unpriced ? "text-muted-foreground" : "font-medium text-foreground")}>
          {unpriced ? "Unpriced" : formatMetric(metricOf(figures, metric), metric)}
        </dd>
      </dl>
      <p className="ps-4 text-xs tabular-nums text-muted-foreground">
        {metric === "cost"
          ? `${unpriced ? "" : `${percent(share)} of cost · `}${compact.format(figures.tokens)} tokens`
          : `${percent(share)} of tokens · ${figures.costUsd === null ? "unpriced" : formatMetric(figures.costUsd, "cost")}`}
      </p>
    </div>
  );
}

interface UsageSpendProps {
  readonly overview: UsageOverview;
  readonly metric: UsageMetric;
  readonly hidden: ReadonlySet<string>;
}

export function UsageSpend({ overview, metric, hidden }: UsageSpendProps) {
  const { rows, colors, figures, agents, models, stretches } = useMemo(() => {
    const shown = overview.rows.filter((row) => !hidden.has(row.agent));
    return {
      rows: shown,
      colors: agentColors(overview.agents),
      figures: sumRows(shown),
      agents: rankAgents(overview, shown, metric),
      models: rankModels(shown, metric),
      stretches: byStretch(overview, shown),
    };
  }, [overview, metric, hidden]);
  const ranked = useMemo(() => agents.map(({ item }) => item), [agents]);
  if (rows.length === 0) return <Note>No turns in this period.</Note>;

  const hourly = overview.period === "24h";
  const threadsOf = (agent: string) => overview.threads.byAgent[agent] ?? 0;
  // A thread that switched agents ran on both, so the parts can't simply be added up.
  const threads = ranked.length === 1 ? threadsOf(ranked[0]!.id) : overview.threads.total;
  return (
    <>
      <section className="grid gap-8 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Headline figures={figures} metric={metric} note={costNote(figures, models)} threads={threads} />
          {agents.map((entry) => (
            <AgentRow color={colors.get(entry.item.id)} key={entry.item.id} metric={metric} ranked={entry} threads={threadsOf(entry.item.id)} />
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <h2 className="text-sm font-medium text-foreground">
            {hourly ? "Hourly" : "Daily"} {metric === "cost" ? "cost" : "processed tokens"}
          </h2>
          <UsageChart agents={ranked} colors={colors} metric={metric} stretches={stretches} />
        </div>
      </section>
      <UsageTotals figures={figures} />
      <TokenTypes figures={figures} />
      <UsageBreakdown agents={ranked} colors={colors} hourly={hourly} metric={metric} models={models} stretches={stretches} />
    </>
  );
}
