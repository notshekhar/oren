import { expect, test } from "bun:test";

import { makeCommandKeyHandler } from "./commandKeyHandler";

type Parts = Parameters<typeof makeCommandKeyHandler>[0];

/** The handler over a composer with a message typed in it, and what it asked for. */
function typedComposer(phase: "running" | "ready") {
  const did: string[] = [];
  const handle = makeCommandKeyHandler({
    props: { activePendingProgress: null, pendingUserInputs: [], phase, projectSelectionRequired: false },
    status: { composerSendState: { hasSendableContent: true }, isComposerApprovalState: false },
    editing: { resolveActiveComposerTrigger: () => ({ trigger: null }) },
    menu: {
      activeComposerMenuItemRef: { current: null },
      composerMenuItemsRef: { current: [] },
      composerMenuOpenRef: { current: false },
    },
    selection: {},
    submit: { interruptFromEscape: () => did.push("stop"), submitComposer: () => did.push("send") },
    submitKey: "enter",
    isComposerModelPickerOpen: false,
    isStashMenuOpen: false,
  } as unknown as Parts);
  return { did, handle };
}

const key = (more: Partial<KeyboardEvent> = {}) =>
  ({ isComposing: false, keyCode: 27, shiftKey: false, metaKey: false, ctrlKey: false, ...more }) as KeyboardEvent;

test("Escape stops the agent and leaves what is typed where it is", () => {
  const { did, handle } = typedComposer("running");
  expect(handle("Escape", key())).toBe(true);
  expect(did).toEqual(["stop"]);
});

test("Escape does nothing while the agent is idle or an input method is composing", () => {
  const idle = typedComposer("ready");
  expect(idle.handle("Escape", key())).toBe(false);
  const composing = typedComposer("running");
  expect(composing.handle("Escape", key({ keyCode: 229 }))).toBe(false);
  expect([...idle.did, ...composing.did]).toEqual([]);
});

test("Enter still sends the message mid-turn", () => {
  const { did, handle } = typedComposer("running");
  expect(handle("Enter", key({ keyCode: 13 }))).toBe(true);
  expect(did).toEqual(["send"]);
});
