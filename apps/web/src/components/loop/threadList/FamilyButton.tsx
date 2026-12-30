/** What on a row opens the list of its helpers and branches (FamilyPopup.tsx): the quiet count, or the helpers' news. */
import { BotIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "../../../lib/utils";
import { ZedGitBranch } from "../../icons/zed";
import { AgentLogos } from "./AgentLogos";
import { helperAgents, helperSummary, type HelperRow } from "./helpers.logic";

/** Finds either button in the page. */
export const FAMILY_BUTTON = "[data-family-button]";

interface Opens {
  readonly open: boolean;
  readonly onToggle: () => void;
}

function FamilyButton({ label, className, open, onToggle, children }: Opens & { label: string; className?: string; children: ReactNode }) {
  return (
    // Not a button: the row around it is a link, which can't hold one.
    <span
      data-family-button
      aria-expanded={open}
      aria-haspopup="dialog"
      aria-label={label}
      className={cn(
        "flex shrink-0 cursor-pointer items-center rounded-full outline-hidden ring-ring transition-colors hover:text-sidebar-foreground focus-visible:ring-2",
        className,
        open && "text-sidebar-foreground",
      )}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggle();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        onToggle();
      }}
      role="button"
      tabIndex={0}
    >
      {children}
    </span>
  );
}

const counted = (count: number, one: string, many: string) => (count > 0 ? [`${count} ${count === 1 ? one : many}`] : []);

/** How many helpers and branches the thread has: always on its row, since they are found nowhere else. */
export function FamilyCount({ helpers, branches, ...opens }: Opens & { helpers: number; branches: number }) {
  if (helpers + branches === 0) return null;
  const label = [...counted(helpers, "subthread", "subthreads"), ...counted(branches, "branch", "branches")].join(", ");
  return (
    <FamilyButton {...opens} className="h-5 gap-1.5 px-1 text-[10.5px] text-sidebar-muted-foreground/80 tabular-nums" label={label}>
      {helpers > 0 ? (
        <span className="flex items-center gap-0.5">
          <BotIcon aria-hidden className="size-3" />
          {helpers}
        </span>
      ) : null}
      {branches > 0 ? (
        <span className="flex items-center gap-0.5">
          <ZedGitBranch aria-hidden className="size-3" />
          {branches}
        </span>
      ) : null}
    </FamilyButton>
  );
}

/** "2 working", with the marks of the agents at it. `failures`: helpers that ended in an error you haven't seen. */
export function HelperNews({ helpers, failures, ...opens }: Opens & { helpers: readonly HelperRow[]; failures: number }) {
  const summary = helperSummary(helpers, failures);
  if (!summary) return null;
  return (
    <FamilyButton
      {...opens}
      className={cn(
        "-mr-1 gap-1 py-px pr-1.5 pl-1",
        summary.state === "asking" && "text-amber-600 dark:text-amber-400",
        summary.state === "failed" && "text-red-600 dark:text-red-400",
      )}
      label={`Subthreads: ${summary.label}`}
    >
      <AgentLogos agents={helperAgents(helpers, summary.state === "failed" ? "done" : summary.state)} />
      {summary.label}
    </FamilyButton>
  );
}
