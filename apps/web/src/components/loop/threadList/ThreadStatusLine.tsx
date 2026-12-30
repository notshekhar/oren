/** The line under a thread's title while there is something to say: what its agent does, and its helpers. */
import type { ReactNode } from "react";

import { loopSessionIdFor } from "../../../loop/handlers/dispatch";
import { WorkingDuration } from "../../sidebarV2/ThreadRowBadges";
import type { SidebarThreadRow } from "../sidebarThreads.logic";
import { useLinger } from "./useLinger";
import { useThreadActivity } from "./useThreadActivity";

/** How long the line stays once the turn ends: long enough to read the last thing it did. */
const STAYS_MS = 3_000;
/** The fold's own time (the `duration-200` below): what is in it goes once it has closed. */
const FOLD_MS = 200;

function StatusText({ row, own, helpersBusy }: { row: SidebarThreadRow; own: boolean; helpersBusy: boolean }) {
  const working = row.state === "working";
  const activity = useThreadActivity(loopSessionIdFor(row.id), working);
  if (row.state === "needs-you") return "Waiting for your answer";
  if (!own) return helpersBusy ? "Waiting for its subthreads" : null;
  return (
    <>
      <span className="truncate">{activity.text}</span>
      {working && activity.startedAt ? (
        <span className="shrink-0 opacity-70">
          <WorkingDuration startedAt={activity.startedAt} />
        </span>
      ) : null}
    </>
  );
}

export function ThreadStatusLine({
  row,
  news,
  helpersBusy,
}: {
  row: SidebarThreadRow;
  /** The helpers' news; null when they have nothing to say. */
  news: ReactNode;
  /** An agent it started is at work, so it will hear from it. */
  helpersBusy: boolean;
}) {
  const fresh = useLinger(row.state === "working" || row.state === "needs-you", STAYS_MS);
  const open = fresh || news !== null;
  const drawn = useLinger(open, FOLD_MS);
  return (
    <span
      className="grid transition-[grid-template-rows,opacity] duration-200 ease-out data-[open=false]:grid-rows-[0fr] data-[open=true]:grid-rows-[1fr] data-[open=false]:opacity-0 motion-reduce:transition-none"
      data-open={open}
    >
      <span className="flex min-w-0 items-center gap-1.5 overflow-hidden text-[11px] text-sidebar-muted-foreground leading-[18px]">
        {drawn ? (
          <>
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              {/* With no news the line is there for the thread itself, also while it folds away. */}
              <StatusText helpersBusy={helpersBusy} own={fresh || news === null} row={row} />
            </span>
            {news}
          </>
        ) : null}
      </span>
    </span>
  );
}
