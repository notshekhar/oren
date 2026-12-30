import type { EnvironmentThreadShell } from "@loop/runtime/state/models";
import { describe, expect, it } from "vitest";

import { threadFamilyOf } from "./threadFamily.logic";

const OPTIONS = { now: "2026-12-30T09:00:00.000Z", autoSettleAfterDays: 3 } as const;

/** Cast for the same reason as sidebarThreads.logic.test.ts: the shell's ids are branded. */
function thread(id: string, parentThreadId: string | null, threadKind: string | null, overrides: Record<string, unknown> = {}): EnvironmentThreadShell {
  return {
    environmentId: "mac",
    projectId: "/work/oren",
    id,
    title: id,
    parentThreadId,
    threadKind,
    createdAt: "2026-12-30T01:00:00.000Z",
    updatedAt: "2026-12-30T08:00:00.000Z",
    agents: ["claude-code"],
    archivedAt: null,
    session: null,
    ...overrides,
  } as unknown as EnvironmentThreadShell;
}

const THREADS = [
  thread("main", null, null),
  thread("done", "main", "subthread"),
  thread("nested", "done", "subagent", { session: { status: "running" } }),
  thread("asks", "main", "subthread", { hasPendingApprovals: true }),
  thread("branch", "done", "branch"),
  thread("under-branch", "branch", "subthread"),
  thread("loner", null, null),
];

function family(threadId: string, threads = THREADS) {
  const found = threadFamilyOf(threads, { environmentId: "mac", threadId }, OPTIONS);
  return found && { main: found.main.id, helpers: found.helpers.map(({ row }) => row.id) };
}

describe("the family the footer lists", () => {
  it("is one flat list, what asks first, and the same from inside a subthread or a branch", () => {
    const whole = { main: "main", helpers: ["asks", "nested", "done", "branch", "under-branch"] };
    expect(family("main")).toEqual(whole);
    expect(family("asks")).toEqual(whole);
    expect(family("nested")).toEqual(whole);
    expect(family("branch")).toEqual(whole);
    expect(family("under-branch")).toEqual(whole);
  });

  it("is nothing for a thread alone, or one that isn't there yet", () => {
    expect(family("loner")).toBeNull();
    expect(family("draft")).toBeNull();
  });

  it("leaves out what is archived, but for the thread you are in", () => {
    const threads = THREADS.map((each) => (each.id === "done" ? { ...each, archivedAt: OPTIONS.now } : each));
    expect(family("main", threads)?.helpers).toEqual(["asks"]);
    expect(family("done", threads)?.main).toBe("main");
  });

  it("survives threads that are each other's parent", () => {
    expect(family("a", [thread("a", "b", "subthread"), thread("b", "a", "subthread")])?.helpers).toHaveLength(1);
  });
});
