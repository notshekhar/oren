/**
 * Where a paste, a drop or a picked file goes. Getting one ready takes a
 * moment — an image is made smaller, a file travels to another machine — and
 * the person may open another thread meanwhile. What they add belongs to the
 * message they added it to, so the spot is marked first and filled later.
 */
import { type RefObject, useEffect, useRef } from "react";
import { type ComposerThreadDraftState, useComposerDraftStore } from "../../../composerDraftStore";
import { resolveComposerDraftKey } from "../../../composerDraftStore/targets";
import type { ComposerThreadTarget } from "../../../composerDraftStore/types";
import type { ComposerPromptEditing } from "./useComposerPromptEditing";

export interface InsertionSpot {
  /** Writes at the spot. What is written there next comes after it. */
  insert(text: string): void;
  /** The same, set apart from the words around it. */
  insertApart(text: string): void;
}

/** The open composer, as far as a spot needs it. */
export interface OpenComposer {
  /** The draft it shows now; null once it is gone. */
  readonly shown: () => ComposerThreadTarget | null;
  readonly prompt: () => string;
  /** Writes into the open message, and moves the cursor behind it. */
  readonly insertAt: (at: number, text: string) => void;
}

const isSameDraft = (a: ComposerThreadTarget, b: ComposerThreadTarget): boolean => {
  const state = useComposerDraftStore.getState();
  return resolveComposerDraftKey(state, a) === resolveComposerDraftKey(state, b);
};

const savedPrompt = (target: ComposerThreadTarget): ComposerThreadDraftState["prompt"] =>
  useComposerDraftStore.getState().getComposerDraft(target)?.prompt ?? "";

function apart(before: string, text: string, after: string): string {
  const leading = before.length > 0 && !/\s$/.test(before) ? " " : "";
  return `${leading}${text}${/^\s/.test(after) ? "" : " "}`;
}

export function spotIn(target: ComposerThreadTarget, cursor: number, composer: OpenComposer): InsertionSpot {
  let at = cursor;
  const write = (textBetween: (before: string, after: string) => string) => {
    const shown = composer.shown();
    const isOpen = shown !== null && isSameDraft(shown, target);
    const prompt = isOpen ? composer.prompt() : savedPrompt(target);
    at = Math.min(at, prompt.length);
    const before = prompt.slice(0, at);
    const after = prompt.slice(at);
    const text = textBetween(before, after);
    if (isOpen) composer.insertAt(at, text);
    else useComposerDraftStore.getState().setPrompt(target, `${before}${text}${after}`);
    at += text.length;
  };
  return {
    insert: (text) => write(() => text),
    insertApart: (text) => write((before, after) => apart(before, text, after)),
  };
}

/** Marks the spot at the input's cursor. */
export function useInsertionSpot(
  target: ComposerThreadTarget,
  promptRef: RefObject<string>,
  { applyPromptReplacement, readComposerSnapshot }: ComposerPromptEditing,
): () => InsertionSpot {
  const shownRef = useRef<ComposerThreadTarget | null>(null);
  useEffect(() => {
    shownRef.current = target;
    return () => {
      shownRef.current = null;
    };
  }, [target]);
  return () =>
    spotIn(target, readComposerSnapshot().expandedCursor, {
      shown: () => shownRef.current,
      prompt: () => promptRef.current,
      insertAt: (at, text) => void applyPromptReplacement(at, at, text),
    });
}
