/**
 * Usage: what the agents cost, how much they process and what is left of each
 * plan, laid out after t3code's page. It counts the turns run in oren; the
 * figures come from totals oren core keeps as turns end, so the page opens as
 * fast with a year of them as with a day's.
 */
import { useCallback } from "react";

import { useNowMinute } from "../../hooks/useNowMinute";
import { useAgentQuota } from "../../loop/agentAccount";
import { useSteak, useUsageOverview, type UsageOverview } from "../../loop/usage";
import { cn } from "../../lib/utils";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { Note } from "./Stat";
import { UsageLimits } from "./UsageLimits";
import { UsageSpend } from "./UsageSpend";
import { UsageToolbar } from "./UsageToolbar";
import { type UsageTab, useUsageView } from "./usageView";

const NO_AGENTS: UsageOverview["agents"] = [];

function Activity() {
  const { value: grid } = useSteak();
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium text-foreground">Activity</h2>
      <ActivityHeatmap grid={grid} />
    </section>
  );
}

export function UsagePage() {
  const view = useUsageView();
  const usage = useUsageOverview(view.period);
  const quotas = useAgentQuota();
  const now = Date.parse(`${useNowMinute()}Z`);
  const isLimits = view.tab === "limits";
  const shown = isLimits ? quotas : usage;
  const { change } = view;
  const { reload: reloadLimits } = quotas;
  // A plan's limits move with every turn anywhere, so opening them asks again.
  const openTab = useCallback(
    (tab: UsageTab) => {
      change({ tab });
      if (tab === "limits") void reloadLimits();
    },
    [change, reloadLimits],
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-6 sm:px-8">
        <UsageToolbar
          agents={usage.value?.agents ?? NO_AGENTS}
          loading={shown.loading}
          onRefresh={() => void shown.reload()}
          onTab={openTab}
          view={view}
        />
        {isLimits ? (
          <UsageLimits loading={quotas.loading} now={now} quotas={quotas.value} />
        ) : (
          <>
            {usage.value ? (
              <div className={cn("flex flex-col gap-8 transition-opacity", usage.value.period !== view.period && "opacity-50")}>
                <UsageSpend hidden={view.hidden} metric={view.tab === "tokens" ? "tokens" : "cost"} overview={usage.value} />
              </div>
            ) : (
              <Note>{usage.loading ? "Adding up your usage…" : "Couldn't read usage here. An older oren on that machine may need an update."}</Note>
            )}
            <Activity />
          </>
        )}
      </div>
    </div>
  );
}
