/**
 * Keeps embedded pages (one an agent showed in the chat, a mini app, an
 * artifact, a document preview) from taking the files somebody drops on them.
 *
 * A drag that enters the window over an iframe goes to that page alone: the
 * app hears nothing, and the page refuses the files. So the pages are closed to
 * the pointer (index.css) before a drag can arrive. Every such drag starts with
 * a press outside oren, and the desktop shell says when there is one.
 *
 * The pointer leaving the window closes them too, but can't be relied on: the
 * document hears nothing of a pointer that leaves from inside an iframe, nor of
 * the window losing focus while an iframe has it.
 *
 * No pointer events are sent during a drag, so any of them means there is none
 * and the pages open again.
 */
import { loopWindow } from "../loop/transport";

const CLOSED_ATTRIBUTE = "data-embedded-pages-closed";

const POINTER_IS_HERE = ["pointermove", "pointerdown", "wheel", "focus"] as const;

interface GuardedDocument {
  readonly documentElement: Pick<HTMLElement, "addEventListener" | "setAttribute" | "removeAttribute">;
  hasFocus(): boolean;
}

/** What the desktop shell hears and the document doesn't. */
interface Shell {
  onFocusChange?(listener: (focused: boolean) => void): () => void;
  onPressElsewhere?(listener: () => void): () => void;
}

export function guardEmbeddedPages(
  page: GuardedDocument = document,
  view: EventTarget = window,
  shell: Shell | null = loopWindow(),
): void {
  const root = page.documentElement;
  const close = () => root.setAttribute(CLOSED_ATTRIBUTE, "");
  const open = () => root.removeAttribute(CLOSED_ATTRIBUTE);
  close();
  shell?.onPressElsewhere?.(close);
  shell?.onFocusChange?.((focused) => {
    if (!focused) close();
  });
  root.addEventListener("mouseleave", close);
  // Another app came to the front with the pointer still over oren. A click
  // into an embedded page blurs the window too, but the document keeps focus.
  view.addEventListener("blur", () => {
    if (!page.hasFocus()) close();
  });
  for (const type of POINTER_IS_HERE) view.addEventListener(type, open, { capture: true, passive: true });
}
