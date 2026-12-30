/** The helpers of a thread — its subthreads and subagents, and theirs — as its row and popup show them, and the branches made from it. */
import { descendantsOf } from "../sidebarThreadFamily.logic";
import type { SidebarThreadRow } from "../sidebarThreads.logic";

export type HelperState = "asking" | "working" | "done";

/** Most urgent first: the popup's order, and what the news speaks of. */
const URGENCY: readonly HelperState[] = ["asking", "working", "done"];

export interface HelperRow {
  readonly row: SidebarThreadRow;
  readonly state: HelperState;
  /** 0 for the thread's own helper, 1 for a helper's helper, and so on. */
  readonly depth: number;
}

export function helperStateOf(row: SidebarThreadRow): HelperState {
  if (row.state === "needs-you") return "asking";
  return row.state === "working" ? "working" : "done";
}

/** How urgent a helper is with everything under it. */
function familyRank(row: SidebarThreadRow): number {
  return Math.min(...[row, ...descendantsOf(row)].map((member) => URGENCY.indexOf(helperStateOf(member))));
}

/** Every helper under `parent`, the most urgent first, each followed by its own helpers. */
export function helpersOf(parent: SidebarThreadRow, depth = 0): HelperRow[] {
  return parent.children
    .toSorted((left, right) => familyRank(left) - familyRank(right))
    .flatMap((row) => [{ row, state: helperStateOf(row), depth }, ...helpersOf(row, depth + 1)]);
}

/** The branches of a thread as the popup lists them: each also has a row of its own, by its own day. */
export function branchRows(branches: readonly SidebarThreadRow[]): HelperRow[] {
  return branches.map((row) => ({ row, state: helperStateOf(row), depth: 0 }));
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
