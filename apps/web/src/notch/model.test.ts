import { describe, expect, it } from "vitest";

import type { AskingThread, FinishedThread, NotchState, WorkingThread } from "./bridge";
import { type Action, firstModel, headlineOf, reduce, viewOf } from "./model";

const thread = (id: string, agentId = "claude-code") => ({ id, title: id, project: "oren", agentId });
const asks = (id: string): AskingThread => ({ ...thread(id), prompt: { id: `ask-${id}`, sessionId: id, kind: "url", message: "", url: "", createdAt: 0 } });
const ended = (id: string, endedAt = 1): FinishedThread => ({ ...thread(id), endedAt, failed: false, reply: "", files: [] });
const works = (id: string, agentId?: string): WorkingThread => ({ ...thread(id, agentId), startedAt: 0, doing: "" });
const state = (more: Partial<NotchState> = {}): NotchState => ({
  asking: [],
  working: [],
  finished: [],
  today: 0,
  mayOpen: true,
  quietUntil: null,
  place: { kind: "notch", notchWidth: 200, height: 38, stays: true },
  ...more,
});
const after = (...actions: Action[]) => actions.reduce(reduce, firstModel(state()));
const now = (more: Partial<NotchState>): Action => ({ type: "state", state: state(more) });
const shown = (...actions: Action[]) => {
  const view = viewOf(after(...actions));
  return "thread" in view ? `${view.kind} ${view.thread.id}` : view.kind;
};

describe("what is open in the notch", () => {
  it("the oldest question comes before the next one, and before what is done", () => {
    const all = now({ asking: [asks("a"), asks("b")], finished: [ended("c")] });
    expect(shown(all)).toBe("ask a");
    expect(shown(all, { type: "later", promptId: "ask-a" })).toBe("ask b");
    expect(shown(all, { type: "later", promptId: "ask-a" }, { type: "later", promptId: "ask-b" })).toBe("done c");
  });

  it("nothing opens by itself while it may not, and what ended meanwhile does not come later", () => {
    expect(shown(now({ asking: [asks("a")], finished: [ended("c")], mayOpen: false }))).toBe("closed");
    expect(shown(now({ finished: [ended("c")], mayOpen: false }), now({ finished: [ended("c")] }))).toBe("closed");
    // A question still waits for its answer.
    expect(shown(now({ asking: [asks("a")], mayOpen: false }), now({ asking: [asks("a")] }))).toBe("ask a");
  });

  it("a card that was closed stays closed, until its thread ends once more", () => {
    const first = ended("c", 1);
    const closed: Action[] = [now({ finished: [first] }), { type: "pass", thread: first }];
    expect(shown(...closed, now({ finished: [first] }))).toBe("closed");
    expect(shown(...closed, now({ working: [works("c")] }), now({ finished: [ended("c", 2)] }))).toBe("done c");
  });

  it("the pointer opens the list, but not when it only rests on a card that was answered", () => {
    expect(shown({ type: "hover", on: true })).toBe("list");
    expect(shown({ type: "hover", on: true }, { type: "hover", on: false })).toBe("closed");
    expect(shown(now({ asking: [asks("a")] }), { type: "hover", on: true }, now({}))).toBe("closed");
    expect(shown(now({ finished: [ended("c")] }), { type: "hover", on: true }, { type: "pass", thread: ended("c") })).toBe("closed");
  });

  it("a card picked from the list opens even one put off", () => {
    expect(shown(now({ asking: [asks("a")] }), { type: "later", promptId: "ask-a" }, { type: "pick", sessionId: "a" })).toBe("ask a");
  });

  it("the shortcut opens the field over anything, and the second time adds what was copied", () => {
    const once = after(now({ asking: [asks("a")] }), { type: "summon", what: "new" });
    expect(viewOf(once).kind).toBe("new");
    expect(once.withCopied).toBe(false);
    expect(reduce(once, { type: "summon", what: "new" }).withCopied).toBe(true);
  });

  it("closing it closes all there is, until there is something new", () => {
    const busy = { asking: [asks("a"), asks("b")], finished: [ended("c")] };
    expect(shown(now(busy), { type: "close" }, now(busy))).toBe("closed");
    expect(shown(now(busy), { type: "summon", what: "new" }, { type: "close" })).toBe("closed");
    expect(shown(now(busy), { type: "close" }, now({ ...busy, asking: [...busy.asking, asks("d")] }))).toBe("ask d");
  });

  it("a card picked from the list goes with the pointer, unless somebody types into it", () => {
    const picked: Action[] = [now({ finished: [ended("c")], mayOpen: false }), { type: "hover", on: true }, { type: "pick", sessionId: "c" }];
    expect(shown(...picked)).toBe("done c");
    expect(shown(...picked, { type: "hover", on: false })).toBe("closed");
    expect(shown(...picked, { type: "typing", on: true }, { type: "hover", on: false })).toBe("done c");
  });

  it("a file goes to the thread it was dropped on, with the message still to be written", () => {
    const dropped = after({ type: "drag", on: true }, { type: "drop", files: ["/a.png"], sendTo: "w" });
    expect(viewOf(dropped).kind).toBe("new");
    expect(dropped).toMatchObject({ files: ["/a.png"], sendTo: "w", isDraggedOver: false });
  });
});

describe("what the closed notch says", () => {
  it("the most pressing first", () => {
    const working = [works("w", "codex-cli")];
    expect(headlineOf(state({ asking: [asks("a")], working }))).toEqual({ tone: "asks", text: "asks you", agents: ["claude-code", "codex-cli"] });
    expect(headlineOf(state({ working, finished: [{ ...ended("c"), failed: true }] })).tone).toBe("failed");
    expect(headlineOf(state({ working, finished: [ended("c")] }))).toEqual({ tone: "working", text: "1 working", agents: ["codex-cli"] });
    expect(headlineOf(state()).tone).toBe("idle");
  });
});

describe("at rest", () => {
  it("says how much was done today, and nothing on a day without any", () => {
    expect(headlineOf(state({ today: 7 }))).toEqual({ tone: "today", text: "today", agents: [], count: "7 done" });
    expect(headlineOf(state()).tone).toBe("idle");
    expect(headlineOf(state({ today: 7, working: [works("a")] })).tone).toBe("working");
  });

  it("stays while somebody writes in it, whatever the pointer and the agents do, and goes when it is closed", () => {
    const writing: Action[] = [{ type: "hover", on: true }, { type: "writing", on: true }, { type: "hover", on: false }, now({ asking: [asks("a")] })];
    expect(shown(...writing)).toBe("list");
    expect(shown(...writing, { type: "writing", on: false })).toBe("ask a");
    expect(shown(...writing, { type: "close" })).toBe("closed");
  });
});
