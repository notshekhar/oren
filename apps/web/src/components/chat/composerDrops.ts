/**
 * Everything that can be dropped on the window and end up in the message:
 * files, rows of the file tree, and images, links or text from other apps.
 *
 * Taken in the capture phase, for the whole window. The editor (Lexical)
 * accepts any drop on itself and then throws it away, so a listener that waits
 * for the bubble never gets a drop aimed at the input.
 */
import { useEffect } from "react";
import { useEffectEvent } from "~/hooks/useEffectEvent";
import { COMPOSER_MENTION_DRAG_TYPE, dataTransferHasComposerMention } from "./composerMentionDrag";
import { carriesContent, type DroppedContent, readDroppedContent } from "./droppedContent";

export interface ComposerDropHandlers {
  onFiles(files: File[]): void;
  /** Never focuses the editor itself: doing so mid-drop writes its stale text back over the mention. */
  onMention(mention: string): void;
  onContent(content: DroppedContent): void;
}

type DropKind = "files" | "mention" | "content";

/** On <html> while files are over the window; index.css makes it the only drop target. */
const FILE_DRAG_ATTRIBUTE = "data-file-drag";
/** On <html> while letting go would add to the message; index.css outlines the conversation. */
const ACCEPTED_ATTRIBUTE = "data-composer-drop";

const CONVERSATION = "[data-chat-column]";
const INPUT_ROW = "[data-chat-composer-input-row]";
const TEXT_FIELD = "input, textarea, [contenteditable='true']";

/** An effect the drag's source allows: with any other the system refuses the drop, and nothing says so. */
export function acceptedEffect(allowed: DataTransfer["effectAllowed"]): "copy" | "move" | "link" {
  if (allowed === "move" || allowed === "linkMove") return "move";
  return allowed === "link" ? "link" : "copy";
}

/** What would be added by letting go here, or null to leave the drag to whatever is under it. */
function dropKind(event: DragEvent, startedHere: boolean): DropKind | null {
  const types = event.dataTransfer?.types ?? [];
  const over = (selector: string) => (event.target as Partial<Element> | null)?.closest?.(selector) != null;
  if (dataTransferHasComposerMention(types)) return over(CONVERSATION) ? "mention" : null;
  // Something of oren's own, like a picture in a reply, is only meant for the message when it is let go on it.
  if (startedHere && !over(INPUT_ROW)) return null;
  if (types.includes("Files")) return "files";
  if (!carriesContent(types) || !over(CONVERSATION)) return null;
  return over(TEXT_FIELD) && !over(INPUT_ROW) ? null : "content";
}

function deliver(kind: DropKind, transfer: DataTransfer, handlers: ComposerDropHandlers): void {
  if (kind === "files") handlers.onFiles(Array.from(transfer.files));
  else if (kind === "mention") handlers.onMention(transfer.getData(COMPOSER_MENTION_DRAG_TYPE));
  else handlers.onContent(readDroppedContent(transfer));
}

/**
 * The page is made transparent to the pointer while files are over it, so
 * <html> is under them throughout. A streaming reply replaces the elements
 * under a still pointer, and Chromium refuses a drop on an element it has just
 * found, or sends it to one that is already gone.
 */
export function listenForComposerDrops(
  handlers: ComposerDropHandlers,
  root: Pick<Element, "setAttribute" | "removeAttribute"> = document.documentElement,
  view: Pick<Window, "addEventListener"> = window,
): () => void {
  let startedHere = false;
  const release = () => {
    root.removeAttribute(FILE_DRAG_ATTRIBUTE);
    root.removeAttribute(ACCEPTED_ATTRIBUTE);
  };
  const end = () => {
    startedHere = false;
    release();
  };
  const claim = (event: DragEvent): DropKind | null => {
    const kind = dropKind(event, startedHere);
    if (kind) {
      event.preventDefault();
      event.stopPropagation();
    }
    return kind;
  };
  const onDragOver = (event: DragEvent) => {
    const kind = claim(event);
    if (!kind) return release();
    if (kind === "files" && !startedHere) root.setAttribute(FILE_DRAG_ATTRIBUTE, "");
    root.setAttribute(ACCEPTED_ATTRIBUTE, "");
    if (event.dataTransfer) event.dataTransfer.dropEffect = acceptedEffect(event.dataTransfer.effectAllowed);
  };
  const onDragLeave = (event: DragEvent) => {
    if (event.relatedTarget === null) release();
  };
  const onDrop = (event: DragEvent) => {
    const kind = claim(event);
    end();
    if (kind && event.dataTransfer) deliver(kind, event.dataTransfer, handlers);
  };
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  view.addEventListener("dragstart", () => void (startedHere = true), options);
  view.addEventListener("dragenter", onDragOver, options);
  view.addEventListener("dragover", onDragOver, options);
  view.addEventListener("dragleave", onDragLeave, options);
  view.addEventListener("drop", onDrop, options);
  view.addEventListener("dragend", end, options);
  // The pointer only moves again once a drag is over, however it ended.
  view.addEventListener("pointermove", end, options);
  return () => {
    controller.abort();
    release();
  };
}

/** `enabled` is false for a thread that takes no messages: the system then shows the drop as refused. */
export function useComposerDrops(handlers: ComposerDropHandlers, enabled: boolean): void {
  const onFiles = useEffectEvent(handlers.onFiles);
  const onMention = useEffectEvent(handlers.onMention);
  const onContent = useEffectEvent(handlers.onContent);
  useEffect(() => {
    if (!enabled) return;
    return listenForComposerDrops({
      onFiles: (files) => onFiles(files),
      onMention: (mention) => onMention(mention),
      onContent: (content) => onContent(content),
    });
  }, [enabled]);
}
