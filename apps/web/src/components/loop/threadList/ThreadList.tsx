/** The threads of the sidebar's project, by the day you last wrote in them. */
import { ChevronDownIcon } from "lucide-react";
import { useMemo, useState } from "react";
import type { EnvironmentThreadShell } from "@loop/runtime/state/models";

import { useNowMinute } from "../../../hooks/useNowMinute";
import { cn } from "../../../lib/utils";
import { useSessionPaging } from "../../../loop/useSessionPaging";
import { SessionListEnd } from "../SessionListEnd";
import { SIDEBAR_SETTLED_PAGE } from "../ProjectSidebar.logic";
import { descendantsOf } from "../sidebarThreadFamily.logic";
import type { SidebarThreadOptions } from "../sidebarThreads.logic";
import type { ThreadRowActions } from "../useThreadRowActions";
import { toggleOlder, useOlderOpen } from "./olderFold";
import { buildThreadList, type ThreadListGroup, type ThreadListProject, type ThreadListRow } from "./threadList.logic";
import { ThreadRow } from "./ThreadRow";

const HEADER = "px-2 pt-3 pb-1 font-medium text-[11px] text-sidebar-muted-foreground/80";

function OlderHeader({ label, open }: { label: string; open: boolean }) {
  return (
    <button
      aria-expanded={open}
      className={cn(HEADER, "flex w-full cursor-pointer items-center gap-1 rounded-md text-left outline-hidden ring-ring hover:text-sidebar-foreground focus-visible:ring-2")}
      onClick={toggleOlder}
      type="button"
    >
      {label}
      <ChevronDownIcon aria-hidden className={cn("size-3 transition-transform", !open && "-rotate-90")} />
    </button>
  );
}

const holds = (row: ThreadListRow, threadId: string | null) =>
  [row, ...descendantsOf(row)].some(({ id }) => id === threadId);

/** Older rows on screen: a page more as you near the end, or folded, only the one you are in. */
function useOlderRows(older: readonly ThreadListRow[], activeThreadId: string | null) {
  const open = useOlderOpen();
  const [limit, setLimit] = useState(SIDEBAR_SETTLED_PAGE);
  const rows = open ? older.slice(0, limit) : older.filter((row) => holds(row, activeThreadId));
  return { open, rows, reveal: () => setLimit((count) => count + SIDEBAR_SETTLED_PAGE) };
}

function GroupRows({ rows, ...rest }: { rows: readonly ThreadListRow[]; activeThreadId: string | null } & ThreadRowActions) {
  return (
    <div className="flex flex-col gap-px">
      {rows.map((row) => (
        <ThreadRow key={row.id} row={row} {...rest} />
      ))}
    </div>
  );
}

export function ThreadList({
  threads,
  project,
  options,
  activeThreadId,
  actions,
}: {
  threads: readonly EnvironmentThreadShell[];
  project: ThreadListProject & { readonly title: string };
  options: SidebarThreadOptions;
  activeThreadId: string | null;
  actions: ThreadRowActions;
}) {
  // The day turns over while the list is on screen.
  const minute = useNowMinute();
  const groups = useMemo(
    () => buildThreadList(threads, project, options, new Date()),
    [minute, options, project.environmentId, project.id, threads], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const paging = useSessionPaging({
    environmentIds: [],
    folders: [{ environmentId: project.environmentId, cwd: project.id }],
  });
  const older = groups.find(({ id }) => id === "older")?.rows ?? [];
  const shownOlder = useOlderRows(older, activeThreadId);
  const rowsOf = (group: ThreadListGroup) => (group.id === "older" ? shownOlder.rows : group.rows);

  if (groups.length === 0 && !paging.loading) {
    return <p className="px-2 py-3 text-[13px] text-sidebar-muted-foreground">No threads in {project.title} yet.</p>;
  }
  return (
    <>
      {groups.map((group) => (
        <section aria-label={group.label} key={group.id}>
          {group.id === "older" ? <OlderHeader label={group.label} open={shownOlder.open} /> : <h3 className={HEADER}>{group.label}</h3>}
          <GroupRows activeThreadId={activeThreadId} rows={rowsOf(group)} {...actions} />
        </section>
      ))}
      {/* A folded Older ends the list: reading on past it would fetch every thread there is. */}
      {older.length === 0 || shownOlder.open ? (
        <SessionListEnd
          hidden={older.length - shownOlder.rows.length}
          paging={paging}
          reveal={shownOlder.reveal}
          shown={groups.reduce((sum, group) => sum + rowsOf(group).length, 0)}
        />
      ) : null}
    </>
  );
}
