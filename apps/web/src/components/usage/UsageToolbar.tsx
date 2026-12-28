/** The Usage page's controls: whose usage, over how long, and as what. */
import { ChevronDownIcon, RefreshCwIcon } from "lucide-react";
import { useEffect } from "react";

import type { UsageAgent, UsagePeriod } from "../../loop/usage";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Menu, MenuCheckboxItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { Segmented } from "../ui/segmented";
import { AgentGlyph } from "./AgentGlyph";
import type { UsageTab, useUsageView } from "./usageView";

const PERIODS: ReadonlyArray<{ value: UsagePeriod; label: string }> = [
  { value: "24h", label: "24 hours" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All" },
];
const TABS: ReadonlyArray<{ value: UsageTab; label: string }> = [
  { value: "cost", label: "Cost" },
  { value: "tokens", label: "Tokens" },
  { value: "limits", label: "Limits" },
];

function AgentFilter({ agents, hidden, onChange }: { agents: readonly UsageAgent[]; hidden: ReadonlySet<string>; onChange: (hidden: string[]) => void }) {
  const shown = agents.filter((agent) => !hidden.has(agent.id));
  const label = shown.length === agents.length ? "All agents" : shown.length === 1 ? shown[0]!.name : `${shown.length} agents`;
  const toggle = (id: string, show: boolean) => onChange(show ? [...hidden].filter((other) => other !== id) : [...hidden, id]);
  return (
    <Menu>
      <MenuTrigger render={<Button className="text-muted-foreground" size="sm" variant="ghost" />}>
        {label}
        <ChevronDownIcon className="size-3.5 opacity-60" />
      </MenuTrigger>
      <MenuPopup align="start">
        {agents.map((agent) => (
          <MenuCheckboxItem
            checked={!hidden.has(agent.id)}
            closeOnClick={false}
            // Something always stays shown: an empty page would read as no usage.
            disabled={shown.length === 1 && shown[0]!.id === agent.id}
            key={agent.id}
            onCheckedChange={(show) => toggle(agent.id, show)}
          >
            <span className="flex items-center gap-2">
              <AgentGlyph agent={agent} className="size-3.5" />
              {agent.name}
            </span>
          </MenuCheckboxItem>
        ))}
      </MenuPopup>
    </Menu>
  );
}

const TYPES_INTO = "input, textarea, select, [contenteditable]";

/** C, T and L open the tab they start, as in t3code. */
function useTabKeys(open: (tab: UsageTab) => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest(`${TYPES_INTO}, [role=menu], [role=dialog]`)) return;
      const tab = TABS.find(({ value }) => value[0] === event.key.toLowerCase());
      if (tab) open(tab.value);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);
}

interface UsageToolbarProps {
  readonly view: ReturnType<typeof useUsageView>;
  readonly agents: readonly UsageAgent[];
  readonly loading: boolean;
  readonly onTab: (tab: UsageTab) => void;
  readonly onRefresh: () => void;
}

export function UsageToolbar({ view, agents, loading, onTab, onRefresh }: UsageToolbarProps) {
  const { tab, period, hidden, change } = view;
  useTabKeys(onTab);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Segmented onChange={onTab} options={TABS} value={tab} />
      <div className="flex flex-wrap items-center gap-2">
        {tab === "limits" ? null : (
          <>
            {agents.length > 1 ? <AgentFilter agents={agents} hidden={hidden} onChange={(next) => change({ hidden: next })} /> : null}
            <Segmented onChange={(next) => change({ period: next })} options={PERIODS} value={period} />
          </>
        )}
        <Button aria-label="Refresh" disabled={loading} onClick={onRefresh} size="icon-sm" variant="ghost">
          <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin motion-reduce:animate-none")} />
        </Button>
      </div>
    </div>
  );
}
