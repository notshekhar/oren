/**
 * Cost or tokens over the period: one smooth line per agent, layered rather
 * than stacked so each reads against the same zero. After t3code's.
 */
import { type MouseEvent, type ReactNode, useMemo, useState } from "react";

import type { UsageAgent } from "../../loop/usage";
import { AgentGlyph } from "./AgentGlyph";
import { areaPath, CHART_HEIGHT, CHART_WIDTH, linePath, niceScale, xOf, yOf } from "./chartGeometry";
import { compact, stretchLabel, usd } from "./format";
import { metricOf, NO_USAGE, type StretchUsage, type UsageMetric } from "./usageModel";

interface UsageChartProps {
  /** Biggest first; that one is drawn at the back. */
  readonly agents: readonly UsageAgent[];
  readonly colors: ReadonlyMap<string, string>;
  readonly stretches: readonly StretchUsage[];
  readonly metric: UsageMetric;
}

export function formatMetric(value: number, metric: UsageMetric): string {
  return metric === "cost" ? usd(value) : compact.format(value);
}

const valueOf = (stretch: StretchUsage, agent: string, metric: UsageMetric) =>
  metricOf(stretch.byAgent.get(agent) ?? NO_USAGE, metric);

function buildLines({ agents, stretches, metric }: Omit<UsageChartProps, "colors">) {
  const values = agents.map((agent) => stretches.map((stretch) => valueOf(stretch, agent.id, metric)));
  const scale = niceScale(Math.max(0, ...values.flat()), metric === "cost" ? 0.01 : 1);
  const lines = values.map((own, index) => ({
    agent: agents[index]!.id,
    line: linePath(own.map((value, at) => ({ x: xOf(at, own.length), y: yOf(value, scale.max) }))),
  }));
  return { scale, lines };
}

function Tooltip({ stretch, agents, colors, metric, side }: Omit<UsageChartProps, "stretches"> & { stretch: StretchUsage; side: "left" | "right" }) {
  const active = agents.filter((agent) => valueOf(stretch, agent.id, metric) > 0);
  return (
    <div
      className="absolute top-2 min-w-44 rounded-lg border border-border/60 bg-popover px-2.5 py-2 text-xs shadow-lg"
      style={side === "left" ? { right: 12 } : { left: 12 }}
    >
      <div className="mb-1 text-muted-foreground">{stretchLabel(stretch.stretch)}</div>
      {active.map((agent) => (
        <div className="flex items-center justify-between gap-4 py-0.5" key={agent.id}>
          <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: colors.get(agent.id) }} />
            <AgentGlyph agent={agent} className="size-3" />
            <span className="truncate">{agent.name}</span>
          </span>
          <span className="tabular-nums text-foreground">{formatMetric(valueOf(stretch, agent.id, metric), metric)}</span>
        </div>
      ))}
      <div className="mt-1 flex justify-between gap-4 border-t border-border/60 pt-1">
        <span className="text-muted-foreground">Total</span>
        <span className="tabular-nums text-foreground">{formatMetric(metricOf(stretch.total, metric), metric)}</span>
      </div>
    </div>
  );
}

/** The plot with its crosshair: `children` are the lines, in the chart's own units. */
function Plot({ stretches, tooltip, children }: { stretches: readonly StretchUsage[]; tooltip: (index: number) => ReactNode; children: ReactNode }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const move = (event: MouseEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (width === 0) return;
    const at = Math.round(((event.clientX - left) / width) * (stretches.length - 1));
    setHovered(Math.max(0, Math.min(stretches.length - 1, at)));
  };
  // A shorter period can arrive while the pointer rests past its end.
  const index = hovered === null || hovered >= stretches.length ? null : hovered;
  return (
    <div className="relative h-56 min-w-0 flex-1" onMouseLeave={() => setHovered(null)} onMouseMove={move}>
      <svg aria-hidden className="size-full" preserveAspectRatio="none" viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}>
        {children}
        {index === null ? null : (
          <line
            className="text-muted-foreground"
            stroke="currentColor"
            vectorEffect="non-scaling-stroke"
            x1={xOf(index, stretches.length)}
            x2={xOf(index, stretches.length)}
            y1={0}
            y2={CHART_HEIGHT}
          />
        )}
      </svg>
      {index === null ? null : (
        <div className="pointer-events-none absolute inset-y-0 z-10 w-0" style={{ left: `${(xOf(index, stretches.length) / CHART_WIDTH) * 100}%` }}>
          {tooltip(index)}
        </div>
      )}
    </div>
  );
}

/** The chart's figures for a screen reader, which can't hover a line. */
function ChartTable({ agents, stretches, metric }: Omit<UsageChartProps, "colors">) {
  return (
    <div className="sr-only">
      <table>
        <caption>{metric === "cost" ? "Cost by agent" : "Tokens by agent"}</caption>
        <thead>
          <tr>
            <th scope="col">When</th>
            {agents.map((agent) => (
              <th key={agent.id} scope="col">
                {agent.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {stretches.map((stretch) => (
            <tr key={stretch.stretch}>
              <th scope="row">{stretchLabel(stretch.stretch)}</th>
              {agents.map((agent) => (
                <td key={agent.id}>{formatMetric(valueOf(stretch, agent.id, metric), metric)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function UsageChart({ agents, colors, stretches, metric }: UsageChartProps) {
  const { scale, lines } = useMemo(() => buildLines({ agents, stretches, metric }), [agents, stretches, metric]);
  const marks = [stretches[0], stretches[Math.floor(stretches.length / 2)], stretches.at(-1)];
  const labels = stretches.length > 2 ? marks : [stretches[0], stretches.length > 1 ? stretches.at(-1) : undefined];
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <div aria-hidden className="relative h-56 w-12 shrink-0">
          {scale.ticks.map((tick) => (
            <span
              className="absolute right-0 -translate-y-1/2 text-[10px] tabular-nums text-muted-foreground"
              key={tick}
              style={{ top: `${(yOf(tick, scale.max) / CHART_HEIGHT) * 100}%` }}
            >
              {tick === 0 ? "0" : formatMetric(tick, metric)}
            </span>
          ))}
        </div>
        <Plot
          stretches={stretches}
          tooltip={(index) => (
            <Tooltip
              agents={agents}
              colors={colors}
              metric={metric}
              side={index > stretches.length / 2 ? "left" : "right"}
              stretch={stretches[index]!}
            />
          )}
        >
          {scale.ticks.map((tick) => (
            <line
              className="text-border"
              key={tick}
              stroke="currentColor"
              vectorEffect="non-scaling-stroke"
              x1={0}
              x2={CHART_WIDTH}
              y1={yOf(tick, scale.max)}
              y2={yOf(tick, scale.max)}
            />
          ))}
          {lines.map(({ agent, line }) => (
            <path d={areaPath(line)} fill={colors.get(agent)} fillOpacity={0.12} key={agent} />
          ))}
          {lines.map(({ agent, line }) => (
            <path d={line} fill="none" key={agent} stroke={colors.get(agent)} strokeWidth={2} vectorEffect="non-scaling-stroke" />
          ))}
        </Plot>
      </div>
      <div aria-hidden className="flex justify-between ps-14 text-[10px] text-muted-foreground uppercase">
        {labels.map((stretch, index) => (
          // First, middle and last: positions, not things.
          // eslint-disable-next-line react/no-array-index-key
          <span key={index}>{stretch ? stretchLabel(stretch.stretch) : ""}</span>
        ))}
      </div>
      <ChartTable agents={agents} metric={metric} stretches={stretches} />
    </div>
  );
}
