/**
 * The agents that worked in a thread, as their marks overlapping: the latest
 * in front in full colour, the ones before it dimmer behind. Pointing at them
 * names them; the marks themselves stay still.
 */
import { memo } from "react";

import { providerInstanceInitials } from "../../chat/ProviderInstanceIcon";
import { cn } from "../../../lib/utils";
import { providerPresentation } from "../../../loop/providers";
import { useAgentPresentation } from "../../../loop/providers/useAgentPresentation";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../ui/tooltip";

/** More marks than this are a smear at this size; the rest become a number. */
const MOST_SHOWN = 4;

/** One per agent: two accounts of an agent (`<agent>--<account>`) wear the same mark. */
export function distinctAgents(agents: readonly string[]): string[] {
  const seen = new Set<string>();
  return agents.filter((agent) => {
    const base = agent.split("--")[0]!;
    if (seen.has(base)) return false;
    seen.add(base);
    return true;
  });
}

/**
 * The disc behind a mark cuts it out of the one it overlaps, so it has to be
 * exactly what the row is drawn on: the sidebar, with the row's own wash
 * (`--row-wash`, set by the row) over it.
 */
const DISC = "bg-[image:linear-gradient(var(--row-wash,transparent),var(--row-wash,transparent))] bg-(--row-surface,var(--sidebar))";

/** `front`: the latest agent. `last`: the furthest back, which overlaps nothing. */
function AgentLogo({ agent, front, last }: { agent: string; front: boolean; last: boolean }) {
  const { icon: Icon, label } = useAgentPresentation(agent);
  return (
    <span
      className={cn(
        "flex size-[18px] shrink-0 items-center justify-center rounded-full",
        !last && "-ml-1.5",
        DISC,
      )}
    >
      <span className={cn("flex text-sidebar-foreground", !front && "opacity-60 grayscale")}>
        {Icon ? (
          <Icon aria-hidden className="size-3.5" />
        ) : (
          <span className="font-semibold text-[8px] leading-none">{providerInstanceInitials(label)}</span>
        )}
      </span>
    </span>
  );
}

/** `agents`: the latest first. */
export const AgentLogos = memo(
  function AgentLogos({ agents, className }: { agents: readonly string[]; className?: string }) {
    const distinct = distinctAgents(agents);
    if (distinct.length === 0) return null;
    const shown = distinct.slice(0, MOST_SHOWN);
    const hidden = distinct.length - shown.length;
    // Named when read, not when drawn: an agent's name can arrive after its row.
    const names = () => distinct.map((agent) => providerPresentation(agent).label).join(", ");
    return (
      <Tooltip>
        <TooltipTrigger
          render={<span aria-label={names()} className={cn("flex shrink-0 items-center", className)} role="img" />}
        >
          {hidden > 0 ? <span className="mr-0.5 text-[10px] text-sidebar-muted-foreground/80 tabular-nums">+{hidden}</span> : null}
          {/* Drawn last lies on top, so the latest agent comes last. */}
          {shown.toReversed().map((agent) => (
            <AgentLogo agent={agent} front={agent === shown[0]} key={agent} last={agent === shown.at(-1)} />
          ))}
        </TooltipTrigger>
        <TooltipPopup side="right">{names()}</TooltipPopup>
      </Tooltip>
    );
  },
  (left, right) => left.className === right.className && left.agents.join() === right.agents.join(),
);
