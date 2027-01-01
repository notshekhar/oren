/** A person's hand on the app: real clicks, keys and typing. Things are named by an expression that finds them. */
import type { App, Box } from "./app";

const COMMAND = 4;
const KEYS = { ArrowDown: 40, Escape: 27, Enter: 13 } as const;

/** The first thing in the window, or in `inside`, whose own words are these. */
export const withText = (text: string, selector = "button, [role], a, label", inside = "document"): string =>
  `[...${inside}.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.textContent.trim() === ${JSON.stringify(text)})`;

/** The first thing big enough to press whose words begin so. */
export const startingWith = (text: string, selector = "button, [role], a"): string =>
  `[...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.textContent.trim().startsWith(${JSON.stringify(text)}) && e.getBoundingClientRect().height > 14)`;

/** By the name it has for a screen reader. */
export const labelled = (label: string): string => `[...document.querySelectorAll("[aria-label]")].find((e) => e.ariaLabel.startsWith(${JSON.stringify(label)}) && e.getBoundingClientRect().height > 0)`;

export const scaled = ({ x, y, width, height }: Box, by: number): Box => ({ x: x * by, y: y * by, width: width * by, height: height * by });

/** Waits for it to be there. In the app's own pixels, which a mouse has too. */
async function boxInApp(app: App, found: string): Promise<Box> {
  await app.until(`!!(${found})`, found);
  return app.run(`(() => { const { x, y, width, height } = (${found}).getBoundingClientRect(); return { x, y, width, height }; })()`);
}

/** Where it is on a picture. */
export const boxOf = async (app: App, found: string): Promise<Box> => scaled(await boxInApp(app, found), await app.zoom());

async function clickOn(app: App, { x, y, width, height }: Box): Promise<void> {
  const point = { x: x + width / 2, y: y + height / 2 };
  await app.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...point });
  for (const type of ["mousePressed", "mouseReleased"]) await app.send("Input.dispatchMouseEvent", { type, ...point, button: "left", clickCount: 1 });
}

export const click = async (app: App, found: string): Promise<void> => clickOn(app, await boxInApp(app, found));

/** Out of the way, so nothing is lit up because the mouse is on it. */
export const pointAway = (app: App): Promise<void> => app.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 });

export async function press(app: App, key: keyof typeof KEYS, modifiers = 0): Promise<void> {
  const event = { key, code: key, windowsVirtualKeyCode: KEYS[key], modifiers };
  await app.send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...event });
  await app.send("Input.dispatchKeyEvent", { type: "keyUp", ...event });
}

/** Command and the down arrow: the chat goes to its newest line and stays there. */
export const follow = (app: App): Promise<void> => press(app, "ArrowDown", COMMAND);

export const INPUT = `document.querySelector('[contenteditable="true"]')`;

export async function type(app: App, text: string): Promise<void> {
  await app.run(`${INPUT}.focus()`);
  await app.send("Input.insertText", { text });
}

/** Leaves nothing in the input. */
export async function clearInput(app: App): Promise<void> {
  await app.run(`(() => { const input = ${INPUT}; input.focus(); getSelection().selectAllChildren(input); })()`);
  await app.send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Backspace", code: "Backspace", windowsVirtualKeyCode: 8 });
}

/** Enter only starts a new line where there is no keyboard to speak of, so the button it is. */
export const sendIt = (app: App): Promise<void> => click(app, labelled("Send message"));
