/**
 * The one-project sidebar's list: which threads get a row, in which day group,
 * and in what order.
 *
 * The order is when the PERSON last wrote, and nothing an agent does changes
 * it, so a row never moves while you are reading or reaching for it. What a
 * thread is doing shows on its row instead (rowMark.ts).
 *
 * Helpers — subthreads and subagents — have no row of their own: they ride on
 * their parent's, behind its count (helpers.logic.ts). A branch is a
 * conversation you started, so it is a row like any other, and its parent
 * lists it too: the two can be days apart.
 */
import type { EnvironmentThreadShell } from "@loop/runtime/state/models";

import { descendantsOf, nestThreadRows, pinnedFirst } from "../sidebarThreadFamily.logic";
import { classifySidebarThread, type SidebarThreadOptions, type SidebarThreadRow } from "../sidebarThreads.logic";

export type DayGroupId = "pinned" | "today" | "yesterday" | "week" | "older";

export interface ThreadListRow extends SidebarThreadRow {
  /** Two rows in the list have this title, so the row says its branch too. */
  readonly sharesTitle: boolean;
  /** The title of the thread a branch was made from; null when it isn't one, or that thread isn't listed. */
  readonly branchedFrom: string | null;
  /** The branches made from it, or from its helpers, newest first. */
  readonly branches: readonly SidebarThreadRow[];
}

export interface ThreadListGroup {
  readonly id: DayGroupId;
  readonly label: string;
  readonly rows: readonly ThreadListRow[];
}

const LABELS: Readonly<Record<DayGroupId, string>> = {
  pinned: "Pinned",
  today: "Today",
  yesterday: "Yesterday",
  week: "Last 7 days",
  older: "Older",
};

const isHelper = (row: SidebarThreadRow) => row.kind === "subthread" || row.kind === "subagent";

/** The start of the day `daysAgo` days before `now`, here: by the calendar, since a day is not always 24 hours. */
function dayStart(now: Date, daysAgo: number): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo).getTime();
}

/** Which day group a time falls in. A clock a little ahead on another machine still reads as today. */
export function dayGroupOf(time: number, now: Date): Exclude<DayGroupId, "pinned"> {
  if (time >= dayStart(now, 0)) return "today";
  if (time >= dayStart(now, 1)) return "yesterday";
  return time >= dayStart(now, 6) ? "week" : "older";
}

const lastPrompt = (row: SidebarThreadRow) => Date.parse(row.lastPromptAt) || 0;

/** Newest first. Two written in the same moment keep one order, or they would swap at every refresh. */
const byLastPrompt = (left: SidebarThreadRow, right: SidebarThreadRow): number =>
  lastPrompt(right) - lastPrompt(left) || (left.id < right.id ? -1 : 1);

export interface ThreadListProject {
  readonly id: string;
  /** Its machine: a project id is a folder, the same on every machine paired. */
  readonly environmentId: string;
}

/** The project's rows, each carrying its helpers as `children`: also one that works in another folder. */
function listRows(
  threads: readonly EnvironmentThreadShell[],
  project: ThreadListProject,
  options: SidebarThreadOptions,
): ThreadListRow[] {
  const all = threads.filter((thread) => thread.archivedAt === null).map((thread) => classifySidebarThread(thread, options));
  const rows = nestThreadRows(all, isHelper).filter(
    (row) => row.projectId === project.id && row.environmentId === project.environmentId,
  );
  const titles = new Map<string, string>(all.map((row) => [row.id, row.title]));
  const branches = all.filter(({ kind }) => kind === "branch").toSorted(byLastPrompt);
  const branchesOf = (row: SidebarThreadRow) => {
    const family = new Set<string>([row, ...descendantsOf(row)].map(({ id }) => id));
    return branches.filter(({ environmentId, parentId }) => environmentId === row.environmentId && parentId !== null && family.has(parentId));
  };
  const uses = new Map<string, number>();
  for (const row of rows) uses.set(row.title, (uses.get(row.title) ?? 0) + 1);
  return rows.map((row) => ({
    ...row,
    sharesTitle: uses.get(row.title)! > 1,
    branchedFrom: (row.kind === "branch" && row.parentId && titles.get(row.parentId)) || null,
    branches: branchesOf(row),
  }));
}

/** The list, group by group; a group with nothing in it is left out. */
export function buildThreadList(
  threads: readonly EnvironmentThreadShell[],
  project: ThreadListProject,
  options: SidebarThreadOptions,
  now: Date,
): ThreadListGroup[] {
  const rows = listRows(threads, project, options);
  const groups: Record<DayGroupId, ThreadListRow[]> = {
    pinned: pinnedFirst(rows),
    today: [],
    yesterday: [],
    week: [],
    older: [],
  };
  for (const row of rows.filter(({ pinnedAt }) => pinnedAt === null).toSorted(byLastPrompt)) {
    groups[dayGroupOf(lastPrompt(row), now)].push(row);
  }
  return (Object.keys(LABELS) as DayGroupId[])
    .filter((id) => groups[id].length > 0)
    .map((id) => ({ id, label: LABELS[id], rows: groups[id] }));
}

/** What a row draws. `updatedAt` is not here: it changes with every save of a running turn. */
const DRAWN = ["title", "branch", "worktreePath", "state", "pinnedAt", "lastPromptAt", "kind", "parentId", "sharesTitle", "branchedFrom"] as const;

/** Whether two rows draw the same, their helpers too: every refresh of the list makes new row objects. */
export function sameThreadRow(left: SidebarThreadRow, right: SidebarThreadRow): boolean {
  if (left === right) return true;
  const a = left as Partial<ThreadListRow>;
  const b = right as Partial<ThreadListRow>;
  return (
    left.id === right.id &&
    left.environmentId === right.environmentId &&
    DRAWN.every((key) => a[key] === b[key]) &&
    left.agents.join() === right.agents.join() &&
    sameThreadRows(left.children, right.children) &&
    sameThreadRows(a.branches ?? [], b.branches ?? [])
  );
}

const sameThreadRows = (left: readonly SidebarThreadRow[], right: readonly SidebarThreadRow[]): boolean =>
  left.length === right.length && left.every((row, index) => sameThreadRow(row, right[index]!));
