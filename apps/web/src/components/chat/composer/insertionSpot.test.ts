import { scopeThreadRef } from "@loop/runtime/environment";
import { EnvironmentId, ThreadId } from "@loop/contracts";
import { beforeEach, expect, it } from "vitest";

import { useComposerDraftStore } from "../../../composerDraftStore";
import type { ComposerThreadTarget } from "../../../composerDraftStore/types";
import { spotIn } from "./insertionSpot";

const thread = (id: string) => scopeThreadRef(EnvironmentId.make("local"), ThreadId.make(id));
const pastedInto = thread("pasted-into");
const other = thread("other");
const promptOf = (target: ComposerThreadTarget) => useComposerDraftStore.getState().getComposerDraft(target)?.prompt ?? "";

/** An input that shows one thread's draft, and can show another's or none. */
function openOn(first: ComposerThreadTarget) {
  let shown: ComposerThreadTarget | null = first;
  return {
    show: (next: ComposerThreadTarget | null) => (shown = next),
    composer: {
      shown: () => shown,
      prompt: () => (shown ? promptOf(shown) : ""),
      insertAt: (at: number, text: string) => {
        const prompt = promptOf(shown!);
        useComposerDraftStore.getState().setPrompt(shown!, prompt.slice(0, at) + text + prompt.slice(at));
      },
    },
  };
}

beforeEach(() => {
  useComposerDraftStore.getState().setPrompt(pastedInto, "look at this");
  useComposerDraftStore.getState().setPrompt(other, "something else");
});

it("puts what is ready late into the thread it was added to, not the one open by then", () => {
  const { composer, show } = openOn(pastedInto);
  const spot = spotIn(pastedInto, 4, composer);
  show(other);
  spot.insertApart("/tmp/a.ts");
  expect(promptOf(pastedInto)).toBe("look /tmp/a.ts at this");
  expect(promptOf(other)).toBe("something else");
});

it("keeps it when no thread is open any more", () => {
  const { composer, show } = openOn(pastedInto);
  const spot = spotIn(pastedInto, 12, composer);
  show(null);
  spot.insertApart("/tmp/a.ts");
  expect(promptOf(pastedInto)).toBe("look at this /tmp/a.ts ");
});

it("writes one after the other into the open message", () => {
  const spot = spotIn(pastedInto, 99, openOn(pastedInto).composer);
  spot.insert("[1]");
  spot.insertApart("/tmp/a.ts");
  expect(promptOf(pastedInto)).toBe("look at this[1] /tmp/a.ts ");
});
