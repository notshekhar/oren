import { afterEach, describe, expect, test } from "bun:test";

import { NotchThreads, type ThreadRow } from "./threads.js";

/** Longer than it waits before it tells. */
const TOLD_MS = 160;
const made: NotchThreads[] = [];
afterEach(() => {
  for (const threads of made.splice(0)) threads.stop();
});

function follow(answers: Partial<Record<string, (sessionId: string) => unknown>> = {}) {
  let told = 0;
  const row = (id: string): ThreadRow => ({ cwd: "/p/oren", name: `Thread ${id}`, provider: "claude-code" });
  const threads = new NotchThreads({
    call: async (method, { sessionId }) => (answers[method] ?? (method === "session.get" ? row : () => null))(sessionId),
    machineName: (id) => (id === "m1" ? "Studio" : undefined),
    onChange: () => (told += 1),
    now: () => 1000,
  });
  made.push(threads);
  const status = (sessionId: string, more: object, machineId?: string) => threads.tap({ method: "session.status", params: { sessionId, ...more }, ...(machineId ? { machineId } : {}) });
  return {
    threads,
    told: () => told,
    starts: (id: string, machineId?: string) => status(id, { change: "running", running: true }, machineId),
    ends: (id: string, outcome: string, reply = "") => status(id, { change: "running", running: false, outcome, reply }),
    changes: (id: string, change: string) => status(id, { change }),
    sends: (sessionId: string, type: string, data: unknown) => threads.tap({ method: "session.event", params: { sessionId, part: { type, data } } }),
    settle: () => Bun.sleep(TOLD_MS),
  };
}

describe("the threads in the notch", () => {
  test("works with what its agent does now, then is done with its last words and its files", async () => {
    const { threads, starts, sends, ends, settle } = follow({ "checkpoint.latest": () => ({ createdAt: 1500, files: [{ path: "a.ts", kind: "modified", additions: 2, deletions: 1 }] }) });
    starts("a");
    sends("a", "tool-call", { toolName: "bash", input: { command: "bun test\necho" } });
    await settle();
    expect(threads.lists.working).toEqual([{ id: "a", title: "Thread a", project: "oren", agentId: "claude-code", startedAt: 1000, doing: "Running bun test" }]);
    ends("a", "done", "All green.");
    await settle();
    expect(threads.lists.working).toEqual([]);
    expect(threads.lists.finished).toEqual([{ id: "a", title: "Thread a", project: "oren", agentId: "claude-code", endedAt: 1000, failed: false, reply: "All green.", files: [{ path: "a.ts", additions: 2, deletions: 1 }] }]);
  });

  test("what an earlier turn changed is not this one's; its own come once they are saved", async () => {
    let createdAt = 900;
    const { threads, starts, ends, changes, settle } = follow({ "checkpoint.latest": () => ({ createdAt, files: [{ path: "a.ts", additions: 1, deletions: 0 }] }) });
    starts("a");
    ends("a", "done");
    await settle();
    expect(threads.lists.finished[0]?.files).toEqual([]);
    createdAt = 1100;
    changes("a", "updated");
    await settle();
    expect(threads.lists.finished[0]?.files).toHaveLength(1);
  });

  test("a usage limit is told apart from another failure, though it is known only after the turn", async () => {
    let limit: object | null = null;
    const { threads, starts, ends, changes, settle } = follow({ "thread.state": () => ({ limit }) });
    starts("a");
    ends("a", "error");
    await settle();
    expect(threads.lists.finished[0]).toMatchObject({ failed: true });
    expect(threads.lists.finished[0]?.limit).toBeUndefined();
    limit = { resetAt: 5000 };
    changes("a", "state");
    await settle();
    expect(threads.lists.finished[0]?.limit).toEqual({ resetAt: 5000 });
  });

  test("no news: a turn the person stopped, one that goes on with what was queued, and helpers", async () => {
    const helper = (id: string): ThreadRow => ({ cwd: "/p/oren", provider: "claude-code", ...(id === "helper" ? { threadKind: "subagent" } : {}) });
    const { threads, starts, ends, settle } = follow({ "session.get": helper });
    for (const id of ["stopped", "queued", "helper"]) starts(id);
    await settle();
    expect(threads.lists.working.map(({ id }) => id)).toEqual(["stopped", "queued"]);
    ends("stopped", "cancelled");
    ends("queued", "done");
    starts("queued");
    ends("helper", "done");
    await settle();
    expect(threads.lists.finished).toEqual([]);
  });

  test("a question stays until it is answered anywhere, and goes with its turn; a sign-in's is not one", async () => {
    const { threads, starts, sends, ends, settle } = follow();
    const ids = () => threads.lists.asking.map(({ prompt }) => prompt.id);
    starts("a");
    starts("b");
    sends("a", "prompt", { id: "p1" });
    sends("b", "prompt", { id: "p2" });
    sends("agent:claude-code", "prompt", { id: "p3" });
    await settle();
    expect(ids()).toEqual(["p1", "p2"]);
    sends("a", "prompt-settled", { id: "p1" });
    ends("b", "cancelled");
    expect(ids()).toEqual([]);
  });

  test("names another computer, and forgets what was seen", async () => {
    const { threads, starts, ends, settle } = follow();
    starts("a", "m1");
    await settle();
    expect(threads.lists.working[0]?.machine).toBe("Studio");
    ends("a", "done");
    await settle();
    threads.forget(["a"]);
    expect(threads.lists.finished).toEqual([]);
  });

  test("an answer that streams is told of once, not word by word", async () => {
    const { told, starts, sends, settle } = follow();
    starts("a");
    await settle();
    const before = told();
    for (let word = 0; word < 500; word++) sends("a", "text-delta", "word ");
    await settle();
    expect(told() - before).toBe(1);
  });
});
