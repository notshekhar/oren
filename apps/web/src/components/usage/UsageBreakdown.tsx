/** The period as a table: by model, or by day (by hour for the last 24). */
import { useState } from "react";

import type { UsageAgent } from "../../loop/usage";
import { Segmented } from "../ui/segmented";
import { AgentGlyph } from "./AgentGlyph";
import { compact, percent, stretchLabel, usd } from "./format";
import { metricOf, NO_USAGE, type Ranked, type StretchUsage, type UsageFigures, type UsageMetric, type UsedModel } from "./usageModel";
import { formatMetric } from "./UsageChart";

const HEAD = "py-2 font-normal whitespace-nowrap";
const ROW = "border-b border-border/50 text-right whitespace-nowrap tabular-nums text-muted-foreground transition-colors hover:bg-muted/40";

function Cost({ figures }: { readonly figures: UsageFigures }) {
  if (figures.costUsd === null) return <span className="text-muted-foreground/70">{figures.tokens > 0 ? "Unpriced" : "—"}</span>;
  return <span className="text-foreground">{usd(figures.costUsd)}</span>;
}

interface ModelTableProps {
  readonly models: readonly Ranked<UsedModel>[];
  readonly agents: ReadonlyMap<string, UsageAgent>;
  readonly colors: ReadonlyMap<string, string>;
}

function ModelTable({ models, agents, colors }: ModelTableProps) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-right text-xs text-muted-foreground">
          <th className={`${HEAD} pe-3 ps-2 text-left`}>#</th>
          <th className={`${HEAD} w-full text-left`}>Model</th>
          <th className={`${HEAD} ps-6`}>Cost</th>
          <th className={`${HEAD} hidden ps-6 sm:table-cell`}>Share</th>
          <th className={`${HEAD} pe-2 ps-6`}>Tokens</th>
        </tr>
      </thead>
      <tbody>
        {models.map(({ item, figures, share }, index) => {
          const agent = agents.get(item.agent);
          return (
            <tr className={ROW} key={item.key}>
              <td className="py-2.5 pe-3 ps-2 text-left text-xs">{index + 1}</td>
              <td className="py-2.5 text-left whitespace-normal">
                <span className="flex items-center gap-2 text-foreground">
                  {agent ? <AgentGlyph agent={agent} className="size-3.5" /> : null}
                  {item.name}
                </span>
                <div aria-hidden className="mt-1.5 h-0.5 max-w-48">
                  <div className="h-full rounded-full" style={{ width: `${share * 100}%`, backgroundColor: colors.get(item.agent) }} />
                </div>
              </td>
              <td className="py-2.5 ps-6">
                <Cost figures={figures} />
              </td>
              <td className="hidden py-2.5 ps-6 sm:table-cell">{percent(share)}</td>
              <td className="py-2.5 pe-2 ps-6">{compact.format(figures.tokens)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

interface TimeTableProps {
  readonly stretches: readonly StretchUsage[];
  /** The columns, in the ranking's order. */
  readonly agents: readonly UsageAgent[];
  readonly metric: UsageMetric;
  readonly hourly: boolean;
}

function TimeTable({ stretches, agents, metric, hourly }: TimeTableProps) {
  const active = stretches.filter((stretch) => stretch.total.tokens > 0 || stretch.total.costUsd !== null).reverse();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-right text-xs text-muted-foreground">
            <th className={`${HEAD} w-1/4 ps-2 text-left`}>{hourly ? "Hour" : "Day"}</th>
            {agents.map((agent) => (
              <th className={`${HEAD} ps-4`} key={agent.id}>
                {agent.name}
              </th>
            ))}
            <th className={`${HEAD} ps-4`}>Total</th>
            {metric === "cost" ? <th className={`${HEAD} pe-2 ps-4`}>Tokens</th> : null}
          </tr>
        </thead>
        <tbody>
          {active.map((stretch) => (
            <tr className={ROW} key={stretch.stretch}>
              <td className="py-2 ps-2 text-left text-foreground">{stretchLabel(stretch.stretch)}</td>
              {agents.map((agent) => {
                const figures = stretch.byAgent.get(agent.id) ?? NO_USAGE;
                return (
                  <td className="py-2 ps-4" key={agent.id}>
                    {metric === "cost" ? <Cost figures={figures} /> : figures.tokens > 0 ? compact.format(figures.tokens) : "—"}
                  </td>
                );
              })}
              <td className="py-2 ps-4 text-foreground">{formatMetric(metricOf(stretch.total, metric), metric)}</td>
              {metric === "cost" ? <td className="py-2 pe-2 ps-4">{compact.format(stretch.total.tokens)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type View = "model" | "time";

export function UsageBreakdown({ models, colors, ...time }: TimeTableProps & Pick<ModelTableProps, "models" | "colors">) {
  const [view, setView] = useState<View>("model");
  const views = [
    { value: "model", label: "Model" },
    { value: "time", label: time.hourly ? "Hour" : "Day" },
  ] as const;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-foreground">Breakdown</h2>
        <Segmented<View> onChange={setView} options={views} value={view} />
      </div>
      {view === "model" ? (
        <ModelTable agents={new Map(time.agents.map((agent) => [agent.id, agent]))} colors={colors} models={models} />
      ) : (
        <TimeTable {...time} />
      )}
    </section>
  );
}
