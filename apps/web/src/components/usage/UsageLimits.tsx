/**
 * What is left of each plan's windows, and whether it will last: the tick on a
 * bar is where an even pace would be by now.
 *
 * Limits come from the agent, not from oren. Claude reports none for a login
 * made with a long-lived token (`claude setup-token`; measured 2026-12-18), so
 * an agent with none gets a sentence saying so.
 */
import { GaugeIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";

import type { AgentQuota, QuotaMeter, QuotaPool } from "../../loop/agentAccount";
import type { UsageAgent } from "../../loop/usage";
import { cn } from "../../lib/utils";
import { agentColors } from "./agentColors";
import { AgentGlyph } from "./AgentGlyph";
import { evenPaceLeft, type LimitPace, paceOf, percentLeft, resetsIn } from "./limitPace";
import { Note } from "./Stat";

const PACE: Record<LimitPace, { readonly label: string; readonly Icon: typeof GaugeIcon; readonly className: string }> = {
  ahead: { label: "Faster than it refills", Icon: TrendingUpIcon, className: "text-warning" },
  on: { label: "On pace", Icon: GaugeIcon, className: "text-muted-foreground" },
  under: { label: "Will last", Icon: TrendingDownIcon, className: "text-muted-foreground" },
};

/** The plan's own windows go by their label, a per-model pool by the pool's. */
function meterTitle(pool: QuotaPool, meter: QuotaMeter): string {
  const own = meter.label ?? meter.meterId;
  return pool.poolId === "plan" ? own : (pool.label ?? own);
}

function LimitBar({ left, even, color }: { readonly left: number; readonly even: number | null; readonly color: string | undefined }) {
  return (
    <div aria-hidden className="relative h-5">
      <div className="h-full overflow-hidden rounded-md bg-muted">
        <div className="h-full rounded-md transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${left}%`, backgroundColor: color }} />
      </div>
      {even === null ? null : (
        <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-background" style={{ left: `clamp(2px, ${even}%, calc(100% - 2px))` }} />
      )}
    </div>
  );
}

function LimitCard({ title, meter, color, now }: { title: string; meter: QuotaMeter; color: string | undefined; now: number }) {
  const left = percentLeft(meter);
  const pace = paceOf(meter, now);
  const even = evenPaceLeft(meter, now);
  const reset = resetsIn(meter.resetsAt, now);
  const { label, Icon, className } = PACE[pace ?? "on"];
  return (
    <div className="grid items-center gap-x-6 gap-y-3 rounded-lg border border-border/60 p-4 md:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium text-foreground">{title}</span>
        <span className="flex items-baseline gap-2">
          <span className="text-3xl font-semibold tabular-nums text-foreground">{Math.round(left)}%</span>
          <span className="text-sm text-muted-foreground">left</span>
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-2.5">
        <LimitBar color={color} even={even} left={left} />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {pace ? (
            <span className={cn("inline-flex items-center gap-1.5", className)}>
              <Icon aria-hidden className="size-3.5" />
              {label} · even pace is {Math.round(even!)}% left
            </span>
          ) : (
            <span />
          )}
          {reset ? <span className="tabular-nums">{reset === "now" ? "Resetting now" : `Resets in ${reset}`}</span> : null}
        </div>
      </div>
    </div>
  );
}

function limitNote(quota: AgentQuota): string {
  if (!quota.pools) return "Couldn't be asked for its limits.";
  const usedUp = quota.pools.filter((pool) => pool.meters.length === 0 && pool.state === "exhausted").map((pool) => pool.label ?? pool.poolId);
  return usedUp.length > 0 ? `${usedUp.join(", ")} used up.` : "Reports no plan limits for this sign-in.";
}

export function UsageLimits({ quotas, loading, now }: { quotas: readonly AgentQuota[]; loading: boolean; now: number }) {
  if (quotas.length === 0) return <Note>{loading ? "Asking the agents…" : "No agent is switched on."}</Note>;
  const agents: UsageAgent[] = quotas.map(({ agentId, name, kind, icon }) => ({ id: agentId, name, kind: kind ?? agentId, ...(icon ? { icon } : {}) }));
  const colors = agentColors(agents);
  return quotas.map((quota, index) => {
    const meters = (quota.pools ?? []).flatMap((pool) => pool.meters.map((meter) => ({ pool, meter })));
    return (
      <section className="flex flex-col gap-3" key={quota.agentId}>
        <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <AgentGlyph agent={agents[index]!} />
          {quota.name}
          {meters.length === 0 ? <span className="font-normal text-muted-foreground">{limitNote(quota)}</span> : null}
        </h2>
        {meters.map(({ pool, meter }) => (
          <LimitCard color={colors.get(quota.agentId)} key={`${pool.poolId}:${meter.meterId}`} meter={meter} now={now} title={meterTitle(pool, meter)} />
        ))}
      </section>
    );
  });
}
