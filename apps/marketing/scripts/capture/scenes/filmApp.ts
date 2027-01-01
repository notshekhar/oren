/** An agent makes a small app and then uses it, filmed as it happens: for the top of oren's README. `scripts/capture/readme.ts` makes one picture of it that moves. */
import type { App } from "../app";
import { Film } from "../film";
import { wholeWindow } from "../frames";
import { click, INPUT, labelled } from "../hand";
import { pressInside } from "../inside";
import { hideTheRestless } from "../pictures";
import { pointAt } from "../pointer";
import { toFinish } from "../play";
import { goTo, showSidebar, unfoldInput } from "../view";
import { filmedApp, makes, uses } from "../world/filmApp";
import { APP, DAYS_BEFORE, writeDown } from "./cups";
import type { Scene } from "./scene";

const FRAME = wholeWindow(1040, 640);
const DENSITY = 1.5;
const LETTERS_AT_ONCE = 2;
const KEY_MS = 40;
const A_LOOK_MS = 700;
/** Where they are in the card and in the app, as parts of its width and height. */
const OPEN_BUTTON = { x: 0.1, y: 0.86 };
const FOURTH_CUP = { x: 0.6, y: 0.22 };
const CARD = `document.querySelector("[data-app-card]")`;

async function ask(app: App, text: string): Promise<void> {
  await app.run(`${INPUT}.focus()`);
  for (let at = 0; at < text.length; at += LETTERS_AT_ONCE) {
    await app.send("Input.insertText", { text: text.slice(at, at + LETTERS_AT_ONCE) });
    await Bun.sleep(KEY_MS);
  }
  await Bun.sleep(A_LOOK_MS / 2);
  await click(app, labelled("Send message"));
}

async function shoot(app: App): Promise<void> {
  await app.look(FRAME.window, "dark", DENSITY);
  await Bun.sleep(500);
  await showSidebar(app, false);
  await hideTheRestless(app);
  await goTo(app, `/primary/${filmedApp.id}`);
  await app.until(`!!${INPUT}`, "the input");
  await unfoldInput(app);
  await Bun.sleep(A_LOOK_MS);
  const film = new Film(app, FRAME.clip, async () => {});
  film.roll();
  await Bun.sleep(A_LOOK_MS);
  await ask(app, makes.you);
  await app.until(`!!${CARD}`, "the card", 20);
  for (const [index, cups] of DAYS_BEFORE.entries()) await writeDown(app, index + 1, cups);
  await toFinish(app, filmedApp.id);
  await Bun.sleep(2 * A_LOOK_MS);
  await pointAt(app, CARD, OPEN_BUTTON);
  await click(app, CARD);
  await app.until(`!!${APP}`, "the app");
  await Bun.sleep(3 * A_LOOK_MS);
  await ask(app, uses.you);
  await Bun.sleep(A_LOOK_MS);
  await toFinish(app, filmedApp.id);
  await Bun.sleep(3 * A_LOOK_MS);
  await pointAt(app, APP, FOURTH_CUP);
  await pressInside(app, APP, 3);
  await Bun.sleep(4 * A_LOOK_MS);
  console.log(`film: ${await film.cut()}`);
}

export const filmApp: Scene = { threads: [filmedApp], shoot };
