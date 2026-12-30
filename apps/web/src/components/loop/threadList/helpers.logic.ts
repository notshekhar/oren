/** The helpers of a thread — its subthreads, subagents and branches, and theirs — as its row and the footer's list show them. */
import { descendantsOf } from "../sidebarThreadFamily.logic";
import type { SidebarThreadRow } from "../sidebarThreads.logic";

export type HelperState = "asking" | "working" | "done";

/** Most urgent first: the list's order, and what the news speaks of. */
const URGENCY: readonly HelperState[] = ["asking", "working", "done"];

export interface HelperRow {
  readonly row: SidebarThreadRow;
  readonly state: HelperState;
}

/** A branch is a conversation of your own; the rest an agent started. */
export const isBranch = ({ row }: HelperRow) => row.kind === "branch";

function helperStateOf(row: SidebarThreadRow): HelperState {
  if (row.state === "needs-you") return "asking";
  return row.state === "working" ? "working" : "done";
}

/** `rows` as one flat list, the most urgent first, then the latest used. */
export function helperRows(rows: readonly SidebarThreadRow[]): HelperRow[] {
  return rows
    .map((row) => ({ row, state: helperStateOf(row) }))
    .toSorted(
      (left, right) =>
        URGENCY.indexOf(left.state) - URGENCY.indexOf(right.state) || Date.parse(right.row.updatedAt) - Date.parse(left.row.updatedAt),
    );
}

/** Every helper under `parent`, however deep. */
export function helpersOf(parent: SidebarThreadRow): HelperRow[] {
  return helperRows(descendantsOf(parent));
}

export interface HelperSummary {
  readonly state: HelperState | "failed";
  /** "1 asks you", "2 working", "1 failed", "3 done". */
  readonly label: string;
}

/**
 * What the news says: the most urgent state any helper is in, and how many are
 * in it. `failures`: those that ended in an error you haven't seen, which is
 * the news once none is at work.
 */
export function helperSummary(helpers: readonly HelperRow[], failures = 0): HelperSummary | null {
  const state = URGENCY.find((candidate) => helpers.some((helper) => helper.state === candidate));
  if (!state) return null;
  if (state === "done" && failures > 0) return { state: "failed", label: `${failures} failed` };
  const count = helpers.filter((helper) => helper.state === state).length;
  const words = { asking: count === 1 ? "asks you" : "ask you", working: "working", done: "done" };
  return { state, label: `${count} ${words[state]}` };
}

/** The agents behind helpers in one state, each once. */
export function helperAgents(helpers: readonly HelperRow[], state: HelperState): string[] {
  return [...new Set(helpers.filter((helper) => helper.state === state).flatMap(({ row }) => row.agents.slice(0, 1)))];
}

const counted = (count: number, one: string, many: string) => (count > 0 ? [`${count} ${count === 1 ? one : many}`] : []);

export function countKinds(helpers: readonly HelperRow[]): { readonly subthreads: number; readonly branches: number } {
  const branches = helpers.filter(isBranch).length;
  return { subthreads: helpers.length - branches, branches };
}

/** "4 subthreads, 1 branch". */
export function countLabel(helpers: readonly HelperRow[]): string {
  const { subthreads, branches } = countKinds(helpers);
  return [...counted(subthreads, "subthread", "subthreads"), ...counted(branches, "branch", "branches")].join(", ");
}
