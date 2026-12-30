/** The right end of a thread's row: the one thing about it worth saying, or else when you last wrote in it. */
import { CircleHelpIcon, PencilIcon } from "lucide-react";

import { useNowMinute } from "../../../hooks/useNowMinute";
import { formatRelativeTimeLabel } from "../../../timestampFormat";
import type { UnseenTurn } from "../../../lib/unseenThreads";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../ui/tooltip";
import { ShellBadge } from "../BackgroundShells";
import { compactTimeLabel } from "../ProjectSidebar.logic";

export interface RowMarkFacts {
  /** The thread, or one of its helpers, stopped to ask something. */
  readonly asking: boolean;
  readonly working: boolean;
  readonly unseen: UnseenTurn | null;
  readonly hasDraft: boolean;
  readonly runningShells: number;
}

export type RowMarkKind = "asking" | "failed" | "finished" | "draft" | "shells" | "time";

/** The first that holds, most pressing first. A turn running again is past how the last one ended. */
export function rowMarkOf(facts: RowMarkFacts): RowMarkKind {
  if (facts.asking) return "asking";
  if (facts.unseen && !facts.working) return facts.unseen.failure === null ? "finished" : "failed";
  if (facts.hasDraft) return "draft";
  return facts.runningShells > 0 ? "shells" : "time";
}

export function RelativeTime({ iso }: { iso: string }) {
  useNowMinute();
  return compactTimeLabel(formatRelativeTimeLabel(iso));
}

export function AskingMark() {
  return (
    <CircleHelpIcon aria-label="Waiting on you" className="size-4 text-amber-500 dark:text-amber-400" role="img" />
  );
}

function Dot({ label, className }: { label: string; className: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span aria-label={label} className="flex size-4 items-center justify-center" role="img">
            <span className={`size-2 rounded-full ${className}`} />
          </span>
        }
      />
      <TooltipPopup className="max-w-72 whitespace-pre-wrap" side="right">
        {label}
      </TooltipPopup>
    </Tooltip>
  );
}

export function UnseenMark({ unseen }: { unseen: UnseenTurn }) {
  return unseen.failure === null ? (
    <Dot className="bg-blue-500 dark:bg-blue-400" label="Finished, not yet seen" />
  ) : (
    <Dot className="bg-red-500 dark:bg-red-400" label={unseen.failure} />
  );
}

export function RowMark({ facts, lastPromptAt }: { facts: RowMarkFacts; lastPromptAt: string }) {
  switch (rowMarkOf(facts)) {
    case "asking":
      return <AskingMark />;
    case "failed":
    case "finished":
      return <UnseenMark unseen={facts.unseen!} />;
    case "draft":
      return <PencilIcon aria-label="Unsent message" className="mr-0.5 size-3" role="img" />;
    case "shells":
      return (
        <ShellBadge
          label={`${facts.runningShells} background shell${facts.runningShells === 1 ? "" : "s"} running`}
          running
        />
      );
    case "time":
      return <RelativeTime iso={lastPromptAt} />;
  }
}
