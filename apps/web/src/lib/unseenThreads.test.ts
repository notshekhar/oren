import { afterEach, beforeEach, expect, it, mock } from "bun:test";

type Listener = (event: { sessionId: string; part: unknown }) => void;

const KEY = "oren.unseenThreads";
const stored = new Map<string, string>();
const before = { window: globalThis.window, document: globalThis.document, localStorage: globalThis.localStorage };
let emit: Listener = () => {};
let goTo: (path: string) => void = () => {};

beforeEach(() => {
  stored.clear();
  Object.assign(globalThis, {
    window: { location: { hash: "#/env/open", pathname: "/" }, addEventListener: () => {} },
    document: { hasFocus: () => true },
    localStorage: { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) },
  });
});
afterEach(() => {
  Object.assign(globalThis, before);
});

/** The module reads what was kept as it loads, so each test loads its own. */
async function load(name: string) {
  mock.module("../loop/transport", () => ({ onLoopEvent: (listener: Listener) => ((emit = listener), () => {}) }));
  const unseen = (await import(`./unseenThreads.ts?${name}`)) as typeof import("./unseenThreads");
  unseen.installUnseenThreads((listener) => (goTo = listener));
  return unseen;
}

const ends = (sessionId: string, outcome: string, reply?: string) =>
  emit({ sessionId, part: { type: "session-status", data: { change: "running", running: false, outcome, reply } } });
const kept = () => JSON.parse(stored.get(KEY) ?? "{}") as Record<string, { failure: string | null; reply: string }>;

it("keeps how each unseen turn ended: what was said last, or why it failed", async () => {
  const { markThreadsSeen } = await load("ends");
  ends("done", "done", "**Fixed** the rail.");
  emit({ sessionId: "failed", part: { type: "error", data: { message: "No credit left" } } });
  ends("failed", "error");
  ends("failed-silently", "error");
  ends("stopped", "cancelled");
  // On screen, in a focused window: nothing new in it.
  ends("open", "done");
  expect(kept()).toEqual({
    done: { failure: null, reply: "Fixed the rail." },
    failed: { failure: "No credit left", reply: "" },
    // An older oren on another machine doesn't send what was said.
    "failed-silently": { failure: "The last turn failed", reply: "" },
  });

  markThreadsSeen(["done", "never-marked"]);
  expect(Object.keys(kept())).toEqual(["failed", "failed-silently"]);
});

it("opening a thread reads it, though the window's address changes only after the router tells", async () => {
  await load("opens");
  ends("a", "done", "One.");
  ends("b", "done", "Two.");
  goTo("/env/a");
  expect(Object.keys(kept())).toEqual(["b"]);
});

it("still reads what older orens kept", async () => {
  stored.set(KEY, JSON.stringify(["a", "b"]));
  (await load("list")).markThreadsSeen(["a"]);
  expect(kept()).toEqual({ b: { failure: null, reply: "" } });

  stored.set(KEY, JSON.stringify({ a: null, b: "No credit left", c: null }));
  (await load("failures")).markThreadsSeen(["a"]);
  expect(kept()).toEqual({ b: { failure: "No credit left", reply: "" }, c: { failure: null, reply: "" } });
});
