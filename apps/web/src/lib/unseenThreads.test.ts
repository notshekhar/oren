import { afterEach, beforeEach, expect, it, mock } from "bun:test";

type Listener = (event: { sessionId: string; part: unknown }) => void;

const KEY = "oren.unseenThreads";
const stored = new Map<string, string>();
const before = { window: globalThis.window, document: globalThis.document, localStorage: globalThis.localStorage };
let emit: Listener = () => {};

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
  unseen.installUnseenThreads(() => {});
  return unseen;
}

const ends = (sessionId: string, outcome: string) =>
  emit({ sessionId, part: { type: "session-status", data: { change: "running", running: false, outcome } } });
const kept = () => JSON.parse(stored.get(KEY) ?? "{}") as Record<string, string | null>;

it("keeps how each unseen turn ended, with the reason one failed", async () => {
  const { markThreadsSeen } = await load("ends");
  ends("done", "done");
  emit({ sessionId: "failed", part: { type: "error", data: { message: "No credit left" } } });
  ends("failed", "error");
  ends("failed-silently", "error");
  ends("stopped", "cancelled");
  // On screen, in a focused window: nothing new in it.
  ends("open", "done");
  expect(kept()).toEqual({ done: null, failed: "No credit left", "failed-silently": "The last turn failed" });

  markThreadsSeen(["done", "never-marked"]);
  expect(Object.keys(kept())).toEqual(["failed", "failed-silently"]);
});

it("still reads the list of ids an older oren kept", async () => {
  stored.set(KEY, JSON.stringify(["a", "b"]));
  const { markThreadsSeen } = await load("old");
  markThreadsSeen(["a"]);
  expect(kept()).toEqual({ b: null });
});
