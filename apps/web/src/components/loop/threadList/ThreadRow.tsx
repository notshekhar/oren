/**
 * One thread: its title, the agents that worked in it, and one mark — with a
 * second line only while an agent works, asks, or has helpers with news.
 */
import { Link } from "@tanstack/react-router";
import { scopedThreadKey, scopeThreadRef } from "@loop/runtime/environment";
import { ArchiveIcon } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useThreadHasDraft } from "../../../composerDraftStore";
import { markThreadsSeen, useAnyThreadUnseen, useUnseenFailures, useUnseenTurn } from "../../../lib/unseenThreads";
import { cn } from "../../../lib/utils";
import { useRunningShellCount } from "../../../loop/backgroundShells";
import { loopSessionIdFor } from "../../../loop/handlers/dispatch";
import { useMachine } from "../../../loop/machines";
import { stopRenaming, useRenaming } from "../../../loop/threadTitle";
import { ZedGitBranch } from "../../icons/zed";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../ui/tooltip";
import { ThreadTitleField } from "../ThreadTitleField";
import type { ThreadRowActions } from "../useThreadRowActions";
import { AgentLogos } from "./AgentLogos";
import { FamilyCount, HelperNews } from "./FamilyButton";
import { FamilyPopup } from "./FamilyPopup";
import { branchRows, helpersOf, type HelperRow } from "./helpers.logic";
import { RowMark } from "./RowMark";
import { ThreadStatusLine } from "./ThreadStatusLine";
import { sameThreadRow, type ThreadListRow } from "./threadList.logic";
import { WorkingDot } from "./WorkingDot";

/** Whether the helpers have something to say, and their marks gone once you are in the thread and all are done. */
function useHelperNews(helpers: readonly HelperRow[], parentOpen: boolean) {
  const busy = helpers.some(({ state }) => state !== "done");
  const idsKey = helpers.map(({ row }) => loopSessionIdFor(row.id)).join("\n");
  const ids = useMemo(() => (idsKey ? idsKey.split("\n") : []), [idsKey]);
  const unseen = useAnyThreadUnseen(ids);
  const failures = useUnseenFailures(ids);
  useEffect(() => {
    if (!parentOpen || busy || !unseen) return;
    const look = () => {
      if (document.hasFocus()) markThreadsSeen(ids);
    };
    look();
    window.addEventListener("focus", look);
    return () => window.removeEventListener("focus", look);
  }, [busy, ids, parentOpen, unseen]);
  return { busy, news: busy || unseen, failures };
}

function BranchMark({ from }: { from: string | null }) {
  const label = from ? `Branched from “${from}”` : "Branched from another thread";
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span aria-label={label} className="flex shrink-0 text-sidebar-muted-foreground/80" role="img" />}
      >
        <ZedGitBranch aria-hidden className="size-3" />
      </TooltipTrigger>
      <TooltipPopup className="max-w-72" side="right">
        {label}
      </TooltipPopup>
    </Tooltip>
  );
}

function RowTitle({ row }: { row: ThreadListRow }) {
  const renaming = useRenaming(row.id);
  if (renaming) {
    return (
      <ThreadTitleField
        autoFocus
        className="flex-1 px-1 text-[13px] leading-5"
        onDone={stopRenaming}
        sessionId={loopSessionIdFor(row.id)}
        title={row.title}
      />
    );
  }
  return (
    <span className="flex min-w-0 flex-1 items-baseline gap-1.5 text-[13px] leading-5">
      <span className="min-w-0 truncate">{row.title}</span>
      {row.sharesTitle && row.branch ? (
        // The title is the same on both rows, so it gives way first: the branch tells them apart.
        <span className="max-w-[50%] shrink-0 truncate text-[11px] text-sidebar-muted-foreground/80">{row.branch}</span>
      ) : null}
    </span>
  );
}

/** Takes the mark's place while you point at the row, so nothing shifts under the cursor. */
function ArchiveButton({ title, onArchive }: { title: string; onArchive: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            aria-label={`Archive ${title}`}
            className="absolute inset-y-0 right-0 hidden w-5 cursor-pointer items-center justify-center text-sidebar-muted-foreground/80 hover:text-sidebar-foreground group-hover/thread-row:flex"
            onClick={(event) => {
              // The row is a link; archiving from it must not also open it.
              event.preventDefault();
              event.stopPropagation();
              onArchive();
            }}
            role="button"
            tabIndex={-1}
          />
        }
      >
        <ArchiveIcon aria-hidden className="size-3.5" />
      </TooltipTrigger>
      <TooltipPopup side="right">Archive</TooltipPopup>
    </Tooltip>
  );
}

function useRowMarkFacts(row: ThreadListRow, helpers: readonly HelperRow[], open: boolean) {
  const sessionId = loopSessionIdFor(row.id);
  const hasDraft = useThreadHasDraft(scopedThreadKey(scopeThreadRef(row.environmentId, row.id)));
  return {
    asking: row.state === "needs-you" || helpers.some(({ state }) => state === "asking"),
    working: row.state === "working",
    unseen: useUnseenTurn(sessionId),
    // What you are typing in the open thread is in front of you already.
    hasDraft: hasDraft && !open,
    runningShells: useRunningShellCount(sessionId),
  };
}

export interface ThreadRowProps {
  readonly row: ThreadListRow;
  readonly activeThreadId: string | null;
  readonly openContextMenu: ThreadRowActions["openContextMenu"];
  readonly archive: ThreadRowActions["archive"];
}

/** Which of a row's threads is open: only that row redraws when you move between threads. */
const openIn = ({ row, activeThreadId }: ThreadRowProps): string | null =>
  activeThreadId !== null && (row.id === activeThreadId || helpersOf(row).some((helper) => helper.row.id === activeThreadId))
    ? activeThreadId
    : null;

export const ThreadRow = memo(
  function ThreadRow(props: ThreadRowProps) {
    const { row, activeThreadId, openContextMenu, archive } = props;
    const link = useRef<HTMLAnchorElement>(null);
    const helpers = useMemo(() => helpersOf(row), [row]);
    const branches = useMemo(() => branchRows(row.branches), [row]);
    const [familyOpen, setFamilyOpen] = useState(false);
    const { busy: helpersBusy, news, failures } = useHelperNews(helpers, row.id === activeThreadId);
    const facts = useRowMarkFacts(row, helpers, row.id === activeThreadId);
    const machine = useMachine(row.environmentId);
    const opens = { open: familyOpen, onToggle: useCallback(() => setFamilyOpen((open) => !open), []) };
    // Inside a helper you are still in this thread's work: its row stays lit.
    const lit = openIn(props) !== null;
    return (
      <>
        <Link
          className={cn(
            "group/thread-row flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1 text-sidebar-foreground outline-hidden ring-ring hover:bg-sidebar-row-hover hover:[--row-wash:var(--sidebar-row-hover)] focus-visible:ring-2",
            lit && "bg-sidebar-row-selected [--row-wash:var(--sidebar-row-selected)]",
            machine && machine.state !== "online" && "opacity-55",
          )}
          data-active={lit}
          data-thread-row={row.id}
          onContextMenu={(event) => {
            // Preventing the default is what lets our own menu through.
            event.preventDefault();
            event.stopPropagation();
            openContextMenu(row, { x: event.clientX, y: event.clientY });
          }}
          params={{ environmentId: row.environmentId, threadId: row.id }}
          ref={link}
          to="/$environmentId/$threadId"
        >
          <WorkingDot className="mt-[7px]" on={facts.working && !facts.asking} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex h-5 min-w-0 items-center gap-1.5">
              {row.kind === "branch" ? <BranchMark from={row.branchedFrom} /> : null}
              <RowTitle row={row} />
              {/* The news under the title counts them already. */}
              {news ? null : <FamilyCount branches={branches.length} helpers={helpers.length} {...opens} />}
              <AgentLogos agents={row.agents} />
              <span className="relative flex h-5 min-w-5 shrink-0 items-center justify-end text-[10px] text-sidebar-muted-foreground/80 tabular-nums">
                <span className="flex group-hover/thread-row:invisible">
                  <RowMark facts={facts} lastPromptAt={row.lastPromptAt} />
                </span>
                <ArchiveButton onArchive={() => archive(row)} title={row.title} />
              </span>
            </span>
            <ThreadStatusLine
              news={news ? <HelperNews failures={failures} helpers={helpers} {...opens} /> : null}
              helpersBusy={helpersBusy}
              row={row}
            />
          </span>
        </Link>
        {helpers.length + branches.length > 0 ? (
          <FamilyPopup
            activeThreadId={activeThreadId}
            anchor={link}
            branches={branches}
            helpers={helpers}
            onContextMenu={openContextMenu}
            onOpenChange={setFamilyOpen}
            open={familyOpen}
          />
        ) : null}
      </>
    );
  },
  (left, right) =>
    left.openContextMenu === right.openContextMenu &&
    left.archive === right.archive &&
    openIn(left) === openIn(right) &&
    sameThreadRow(left.row, right.row),
);
