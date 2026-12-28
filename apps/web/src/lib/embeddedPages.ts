/**
 * Keeps embedded pages (an HTML artifact, a document preview) from taking the
 * files somebody drops on them.
 *
 * A drag that enters the window over an iframe goes to that page alone: the
 * app hears nothing, so it cannot step in once the drag has begun, and the
 * page refuses the files. So the pages are already closed to the pointer
 * (index.css) whenever it is outside the window, where every such drag starts.
 * No pointer events are sent during a drag, so any of them means there is none
 * and the pages open again.
 */
const CLOSED_ATTRIBUTE = "data-embedded-pages-closed";

const POINTER_IS_HERE = ["pointermove", "pointerdown", "wheel", "focus"] as const;

interface GuardedDocument {
  readonly documentElement: Pick<HTMLElement, "addEventListener" | "setAttribute" | "removeAttribute">;
  hasFocus(): boolean;
}

export function guardEmbeddedPages(page: GuardedDocument = document, view: EventTarget = window): void {
  const root = page.documentElement;
  const close = () => root.setAttribute(CLOSED_ATTRIBUTE, "");
  const open = () => root.removeAttribute(CLOSED_ATTRIBUTE);
  close();
  root.addEventListener("mouseleave", close);
  // Another app came to the front with the pointer still over oren. A click
  // into an embedded page blurs the window too, but the document keeps focus.
  view.addEventListener("blur", () => {
    if (!page.hasFocus()) close();
  });
  for (const type of POINTER_IS_HERE) view.addEventListener(type, open, { capture: true, passive: true });
}
