/**
 * The footer's word on the open thread's subthreads and branches: "1 working
 * of 4", amber when one asks you something. It opens the list of them.
 */
import type { EnvironmentId, ThreadId } from "@loop/contracts";
import { memo, useMemo, useState } from "react";

import { useUnseenFailures } from "../../../lib/unseenThreads";
import { isInContextMenu } from "../../../contextMenuFallback";
import { cn } from "../../../lib/utils";
import { loopSessionIdFor } from "../../../loop/handlers/dispatch";
import { useThreadShells } from "../../../state/entities";
import { ComposerControl, ComposerControlIcon } from "../../chat/ComposerControl";
import { SubthreadIcon } from "../../icons/SubthreadIcon";
import { ZedGitBranch } from "../../icons/zed";
import { Popover, PopoverPopup, PopoverTrigger } from "../../ui/popover";
import { countLabel, helperSummary, isBranch } from "../threadList/helpers.logic";
import { WorkingDot } from "../threadList/WorkingDot";
import { useSidebarThreadOptions } from "../useSidebarThreadOptions";
import { FamilyList } from "./FamilyList";
import { threadFamilyOf, type ThreadFamily } from "./threadFamily.logic";

const TONE = {
  asking: "text-amber-600 hover:text-amber-600 dark:text-amber-400 dark:hover:text-amber-400",
  failed: "text-red-600 hover:text-red-600 dark:text-red-400 dark:hover:text-red-400",
  working: "",
  done: "",
} as const;

function ControlLabel({ family, failures }: { family: ThreadFamily; failures: number }) {
  const { helpers } = family;
  const summary = helperSummary(helpers, failures);
  if (!summary || summary.state === "done") {
    return (
      <>
        <ComposerControlIcon icon={helpers.every(isBranch) ? ZedGitBranch : SubthreadIcon} />
        <span className="tabular-nums group-data-[chat-composer-footer-compact=true]/footer:hidden">{countLabel(helpers)}</span>
      </>
    );
  }
  return (
    <>
      {summary.state === "working" ? <WorkingDot on /> : <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />}
      <span className="tabular-nums">{summary.label}</span>
      {helpers.length > 1 ? (
        <span className="text-muted-foreground/80 tabular-nums group-data-[chat-composer-footer-compact=true]/footer:hidden">of {helpers.length}</span>
      ) : null}
    </>
  );
}

export const FamilyControl = memo(function FamilyControl({ environmentId, threadId }: { environmentId: EnvironmentId; threadId: ThreadId }) {
  const threads = useThreadShells();
  const options = useSidebarThreadOptions(threads);
  const family = useMemo(() => threadFamilyOf(threads, { environmentId, threadId }, options), [environmentId, options, threadId, threads]);
  const helperIds = useMemo(() => family?.helpers.map(({ row }) => loopSessionIdFor(row.id)) ?? [], [family]);
  const failures = useUnseenFailures(helperIds);
  const [open, setOpen] = useState(false);
  if (!family) return null;
  const state = helperSummary(family.helpers, failures)?.state ?? "done";
  return (
    <Popover
      onOpenChange={(next, details) => {
        if (!next && isInContextMenu(details.event)) return;
        setOpen(next);
      }}
      open={open}
    >
      <PopoverTrigger
        render={<ComposerControl aria-label="Subthreads and branches" className={cn("shrink-0", TONE[state])} data-family-control type="button" />}
      >
        <ControlLabel failures={failures} family={family} />
      </PopoverTrigger>
      <PopoverPopup
        align="start"
        aria-label="Subthreads and branches"
        className="w-[min(26rem,calc(100vw-2rem))]"
        side="top"
        // From the window's height, not `--available-height`: that is no length while the popup is measured, so a `min()` with it caps nothing.
        viewportClassName="max-h-[min(28rem,calc(100vh-5rem))] p-1"
      >
        <FamilyList family={family} onOpen={() => setOpen(false)} openThreadId={threadId} />
      </PopoverPopup>
    </Popover>
  );
});
