/** What a thread's row says about its subthreads and branches. The list of them is in the chat's footer (threadFamily/). */
import { cn } from "../../../lib/utils";
import { SubthreadIcon } from "../../icons/SubthreadIcon";
import { ZedGitBranch } from "../../icons/zed";
import { AgentLogos } from "./AgentLogos";
import { countKinds, countLabel, helperAgents, helperSummary, type HelperRow } from "./helpers.logic";

/** How many subthreads and branches the thread has: always on its row, so they are never out of sight. */
export function FamilyCount({ helpers }: { helpers: readonly HelperRow[] }) {
  if (helpers.length === 0) return null;
  const { subthreads, branches } = countKinds(helpers);
  return (
    <span
      aria-label={countLabel(helpers)}
      className="flex shrink-0 items-center gap-1.5 px-1 text-[10.5px] text-sidebar-muted-foreground/80 tabular-nums"
      role="img"
    >
      {subthreads > 0 ? (
        <span className="flex items-center gap-0.5">
          <SubthreadIcon aria-hidden className="size-3" />
          {subthreads}
        </span>
      ) : null}
      {branches > 0 ? (
        <span className="flex items-center gap-0.5">
          <ZedGitBranch aria-hidden className="size-3" />
          {branches}
        </span>
      ) : null}
    </span>
  );
}

/** "2 working", with the marks of the agents at it. `failures`: subthreads that ended in an error you haven't seen. */
export function HelperNews({ helpers, failures }: { helpers: readonly HelperRow[]; failures: number }) {
  const summary = helperSummary(helpers, failures);
  if (!summary) return null;
  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-1",
        summary.state === "asking" && "text-amber-600 dark:text-amber-400",
        summary.state === "failed" && "text-red-600 dark:text-red-400",
      )}
    >
      <AgentLogos agents={helperAgents(helpers, summary.state === "failed" ? "done" : summary.state)} />
      {summary.label}
    </span>
  );
}
