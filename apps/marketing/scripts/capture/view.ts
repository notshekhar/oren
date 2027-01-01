/** Getting a thread on screen as a person reads it: open, and at its newest line. */
import type { App } from "./app";
import { click, follow, INPUT } from "./hand";

/** The input is the last thing above the footer, or right under a thread that is too short to fill the window. Nothing covers it. */
const isInputInSight = `(() => {
  const input = ${INPUT};
  const { left, top, bottom } = input.getBoundingClientRect();
  const isShort = document.querySelector("[data-timeline-row-id]").getBoundingClientRect().top > 0;
  return (isShort || bottom > innerHeight * 0.8) && bottom < innerHeight && input.parentElement.contains(document.elementFromPoint(left + 20, top + 10));
})()`;

/** In a narrow window the input is folded away until it is tapped. */
export async function unfoldInput(app: App): Promise<void> {
  const words = `document.querySelector('[data-chat-composer-mobile-collapsed="true"] button')`;
  if (!(await app.run(`!!${words}`))) return;
  await click(app, words);
  await Bun.sleep(300);
}

/** To the newest line, where a person reads. A thread that is still measuring its rows slips away again, so it must hold. */
export async function toTheEnd(app: App, name: string): Promise<void> {
  let held = 0;
  for (let press = 0; press < 12; press++) {
    await unfoldInput(app);
    // Or the last button pressed would keep its ring. In a narrow window that would fold the input.
    await app.run(`innerWidth > 640 && ${INPUT}.focus()`);
    await follow(app);
    await Bun.sleep(250);
    held = (await app.run(isInputInSight)) ? held + 1 : 0;
    if (held === 2) return;
  }
  throw new Error(`${name} doesn't stay at its end`);
}

export const goTo = (app: App, address: string): Promise<void> => app.run(`history.pushState({}, "", ${JSON.stringify(address)}), dispatchEvent(new PopStateEvent("popstate"))`);

/** Goes to a thread, and waits for it and its coloured code. */
export async function open(app: App, id: string): Promise<void> {
  await goTo(app, `/primary/${id}`);
  await app.until(`location.pathname.endsWith("/${id}") && !!document.querySelector("[data-timeline-row-id]")`, `${id} to open`);
  await Bun.sleep(500);
}

/** Where oren lets the chat fade out under the title bar. */
export const FADE = 20;

/** Leaves out what is cut through at `edge`, a paragraph, a table or a card, so the picture starts with something whole. 0 brings all of it back. */
export const startWhole = (app: App, edge: number): Promise<void> => app.run(`(() => {
  document.querySelectorAll("[data-left-out]").forEach((e) => { e.style.visibility = ""; delete e.dataset.leftOut; });
  const line = ${edge + FADE};
  const isOnePiece = (e) => e.matches("p, li, pre, table, button") || e.childElementCount === 0 || parseFloat(getComputedStyle(e).borderTopWidth) > 0;
  const leaveOut = (e) => {
    const { top, bottom } = e.getBoundingClientRect();
    // What is in a page of its own can only be left out from inside it.
    if (top >= line || bottom <= ${edge} || e.matches("iframe")) return;
    if (!isOnePiece(e)) return [...e.children].forEach(leaveOut);
    e.dataset.leftOut = "";
    e.style.visibility = "hidden";
  };
  if (${edge} > 0) document.querySelectorAll("[data-timeline-row-id]").forEach(leaveOut);
})()`);

/** The list of threads beside the chat. A window that starts again remembers this. */
export async function showSidebar(app: App, isShown: boolean): Promise<void> {
  if ((await app.run(`!!document.querySelector("[data-thread-row]")?.checkVisibility() && document.querySelector("[data-thread-row]").getBoundingClientRect().x >= 0`)) === isShown) return;
  await click(app, `document.querySelector('[aria-label="Toggle main sidebar"]')`);
  await Bun.sleep(500);
}
