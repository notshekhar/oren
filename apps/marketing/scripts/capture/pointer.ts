/** A pointer to see in a film: the presses go through the debugging protocol, which shows none. */
import type { App } from "./app";
import { boxOf } from "./hand";

const GLIDE_MS = 550;
const ARROW = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M5 3l14 8.500-6.200 1.400L9.500 19z" fill="#fff" stroke="#000" stroke-width="1.400" stroke-linejoin="round"/></svg>';

/** From where it was to the middle of what `found` finds, or of a part of it. */
export async function pointAt(app: App, found: string, part = { x: 0.5, y: 0.5 }): Promise<void> {
  const [{ x, y, width, height }, zoom] = [await boxOf(app, found), await app.zoom()];
  const [left, top] = [(x + width * part.x) / zoom, (y + height * part.y) / zoom];
  await app.run(`(() => {
    let pointer = document.getElementById("film-pointer");
    if (!pointer) {
      pointer = Object.assign(document.createElement("div"), { id: "film-pointer", innerHTML: ${JSON.stringify(ARROW)} });
      pointer.style.cssText = "position: fixed; z-index: 99999; pointer-events: none; transition: left ${GLIDE_MS}ms ease-in-out, top ${GLIDE_MS}ms ease-in-out; left: 60%; top: 80%";
      document.body.append(pointer);
      pointer.getBoundingClientRect();
    }
    pointer.style.left = "${left - 4}px";
    pointer.style.top = "${top - 2}px";
  })()`);
  await Bun.sleep(GLIDE_MS + 150);
}
