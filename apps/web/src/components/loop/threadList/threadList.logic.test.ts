import type { EnvironmentThreadShell } from "@loop/runtime/state/models";
import { describe, expect, it } from "vitest";

import { countLabel, helpersOf, helperSummary } from "./helpers.logic";
import { buildThreadList, dayGroupOf, sameThreadRow } from "./threadList.logic";

const NOW = new Date(2026, 11, 30, 9, 30);
const PROJECT = { id: "/work/oren", environmentId: "mac" };
const OPTIONS = { now: NOW.toISOString(), autoSettleAfterDays: 3 } as const;

/** A time `days` calendar days before now, at `hour` o'clock here. */
const at = (days: number, hour: number) => new Date(2026, 11, 30 - days, hour).toISOString();

/** Cast for the same reason as sidebarThreads.logic.test.ts: the shell's ids are branded. */
function thread(id: string, overrides: Record<string, unknown> = {}): EnvironmentThreadShell {
  return {
    environmentId: "mac",
    projectId: PROJECT.id,
    id,
    title: id,
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    latestTurn: null,
    createdAt: at(20, 1),
    updatedAt: at(0, 9),
    lastPromptAt: at(0, 8),
    agents: ["claude-code"],
    archivedAt: null,
    settledOverride: null,
    settledAt: null,
    session: null,
    latestUserMessageAt: null,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    hasActionableProposedPlan: false,
    ...overrides,
  } as unknown as EnvironmentThreadShell;
}

const running = { session: { status: "running" } };
const child = (id: string, parentThreadId: string, overrides: Record<string, unknown> = {}) =>
  thread(id, { parentThreadId, threadKind: "subthread", ...overrides });
const list = (threads: EnvironmentThreadShell[], options: Partial<typeof OPTIONS> & { asking?: ReadonlySet<string> } = {}) =>
  buildThreadList(threads, PROJECT, { ...OPTIONS, ...options }, NOW);
const ids = (threads: EnvironmentThreadShell[]) => Object.fromEntries(list(threads).map((group) => [group.id, group.rows.map((row) => row.id)]));

describe("the day a thread is under", () => {
  it("goes by the calendar here, not by 24 hours", () => {
    const group = (date: Date) => dayGroupOf(date.getTime(), NOW);
    expect(group(new Date(2026, 11, 30, 0, 0))).toBe("today");
    expect(group(new Date(2026, 11, 29, 23, 59))).toBe("yesterday");
    expect(group(new Date(2026, 11, 29, 0, 0))).toBe("yesterday");
    expect(group(new Date(2026, 11, 28, 23, 59))).toBe("week");
    expect(group(new Date(2026, 11, 24, 0, 0))).toBe("week");
    expect(group(new Date(2026, 11, 23, 23, 59))).toBe("older");
    // Another machine's clock can run ahead of this one.
    expect(group(new Date(2026, 11, 31, 1, 0))).toBe("today");
  });

  it("puts pinned threads first, the newest pin on top, and leaves out groups with nothing", () => {
    const threads = [
      thread("old", { lastPromptAt: at(12, 9) }),
      thread("now"),
      thread("pin-1", { pinnedAt: at(3, 9), lastPromptAt: at(0, 9) }),
      thread("pin-2", { pinnedAt: at(1, 9), lastPromptAt: at(12, 9) }),
      thread("gone", { archivedAt: at(0, 9) }),
    ];
    expect(list(threads).map((group) => group.id)).toEqual(["pinned", "today", "older"]);
    expect(ids(threads)).toEqual({ pinned: ["pin-2", "pin-1"], today: ["now"], older: ["old"] });
  });
});

describe("the order", () => {
  it("is when the person last wrote: working, saving and asking move nothing", () => {
    const calm = [thread("a", { lastPromptAt: at(0, 8) }), thread("b", { lastPromptAt: at(0, 7) }), thread("c", { lastPromptAt: at(1, 7) })];
    const busy = [
      calm[0]!,
      thread("b", { lastPromptAt: at(0, 7), updatedAt: at(0, 9), ...running }),
      thread("c", { lastPromptAt: at(1, 7), updatedAt: at(0, 9), ...running, hasPendingApprovals: true }),
    ];
    expect(ids(busy)).toEqual(ids(calm));
    expect(ids(busy)).toEqual({ today: ["a", "b"], yesterday: ["c"] });
  });

  it("falls back to the last activity on an older oren", () => {
    expect(ids([thread("a", { lastPromptAt: undefined, updatedAt: at(1, 9), agents: undefined })])).toEqual({ yesterday: ["a"] });
  });

  it("keeps to this project on this machine", () => {
    expect(ids([thread("mine"), thread("other", { projectId: "/work/loop" }), thread("same-folder", { environmentId: "mini" })])).toEqual({
      today: ["mine"],
    });
  });
});

describe("helpers and branches", () => {
  it("puts all that came out of a thread on its row: a branch, a branch's helper, one working in another folder", () => {
    const [today, ...rest] = list([
      thread("main"),
      child("fork", "main", { threadKind: "branch" }),
      child("scout", "main", { projectId: "/elsewhere" }),
      child("agent", "scout", { threadKind: "subagent" }),
      child("tester", "fork"),
      child("archived", "main", { threadKind: "branch", archivedAt: at(0, 1) }),
    ]);
    expect(rest).toEqual([]);
    const helpers = today!.rows.map((row) => [row.id, helpersOf(row).map((helper) => helper.row.id).toSorted()]);
    expect(helpers).toEqual([["main", ["agent", "fork", "scout", "tester"]]]);
    expect(countLabel(helpersOf(today!.rows[0]!))).toBe("3 subthreads, 1 branch");
  });

  it("goes by when you last wrote in a branch of it too, and not by its subthreads", () => {
    const old = { lastPromptAt: at(12, 9) };
    expect(
      ids([
        thread("branched", old),
        child("fork", "branched", { threadKind: "branch", lastPromptAt: at(1, 9) }),
        thread("handed-off", old),
        child("scout", "handed-off"),
      ]),
    ).toEqual({ yesterday: ["branched"], older: ["handed-off"] });
  });

  it("says what a pinned branch came from, on the row it then has", () => {
    const [pinned] = list([thread("main"), child("fork", "main", { threadKind: "branch", pinnedAt: at(0, 1) })]);
    expect(pinned!.rows.map((row) => [row.id, row.branchedFrom])).toEqual([["fork", "main"]]);
  });

  it("never loses a helper: pinned, or without its parent in the list, it is a row", () => {
    expect(
      ids([
        thread("main"),
        child("pinned", "main", { pinnedAt: at(0, 1) }),
        thread("archived", { archivedAt: at(0, 1) }),
        child("orphan", "archived"),
        child("stray", "unknown"),
        child("loop-1", "loop-2"),
        child("loop-2", "loop-1"),
      ]),
    ).toEqual({ pinned: ["pinned"], today: ["loop-1", "loop-2", "main", "orphan", "stray"] });
  });

  it("lists what asks first, then what works, a helper's own helpers among them", () => {
    const [today] = list(
      [thread("main"), child("done", "main"), child("busy", "main", running), child("lead", "main"), child("asks", "lead", running)],
      { asking: new Set(["asks"]) },
    );
    const helpers = helpersOf(today!.rows[0]!);
    expect(helpers.map((helper) => [helper.row.id, helper.state])).toEqual([
      ["asks", "asking"],
      ["busy", "working"],
      ["done", "done"],
      ["lead", "done"],
    ]);
    expect(helperSummary(helpers)).toEqual({ state: "asking", label: "1 asks you" });
    expect(helperSummary(helpers.filter((helper) => helper.state === "done"))).toEqual({ state: "done", label: "2 done" });
    expect(helperSummary(helpers, 1)).toEqual({ state: "asking", label: "1 asks you" });
    expect(helperSummary(helpers.filter((helper) => helper.state === "done"), 1)).toEqual({ state: "failed", label: "1 failed" });
    expect(helperSummary([])).toBeNull();
  });
});

describe("a row", () => {
  it("shows its branch only beside another of the same title", () => {
    const rows = list([thread("a", { title: "Fix it" }), thread("b", { title: "Fix it" }), thread("c")])[0]!.rows;
    expect(rows.map((row) => [row.id, row.sharesTitle])).toEqual([["a", true], ["b", true], ["c", false]]);
  });

  it("is drawn again for what it shows, a helper's too, and not for a save", () => {
    const row = (parent: Record<string, unknown>, helper: Record<string, unknown>) => list([thread("a", parent), child("h", "a", helper)])[0]!.rows[0]!;
    const before = row({}, {});
    expect(sameThreadRow(before, row({ updatedAt: at(0, 10) }, { updatedAt: at(0, 10) }))).toBe(true);
    const branched = list([thread("a"), child("h", "a"), child("b", "a", { threadKind: "branch" })])[0]!.rows.find(({ id }) => id === "a")!;
    expect(sameThreadRow(before, branched)).toBe(false);
    for (const changed of [row({ title: "b" }, {}), row(running, {}), row({ agents: ["loop", "claude-code"] }, {}), row({}, running)]) {
      expect(sameThreadRow(before, changed)).toBe(false);
    }
  });
});
