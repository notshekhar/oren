/** Three jobs handed out, and the two questions that come back, answered in either order. */
import { Album, type Look, type Spots } from "../album";
import type { App } from "../app";
import { phone, wholeWindow } from "../frames";
import { click, startingWith, withText } from "../hand";
import { hideTheRestless } from "../pictures";
import { send, tellTheTimes, tidyUp } from "../play";
import { open, showSidebar, toTheEnd } from "../view";
import { linuxFirst, notesFirst, SPLITTING_THREADS } from "../world/splitting";
import type { Scene } from "./scene";

const FRAMES = [wholeWindow(680, 660), phone(750)];
const TONES = { plain: "Plain", cheerful: "Cheerful", haiku: "As a haiku" } as const;
const tone = (name: string): string => startingWith(name, "[role=radio]");
const CONTROL = `document.querySelector("[data-family-control]")`;
const SUBMIT = withText("Submit", "button");
const ALLOW = withText("Allow once", "button");
const QUESTION = { control: CONTROL, submit: SUBMIT, plain: tone(TONES.plain), cheerful: tone(TONES.cheerful), haiku: tone(TONES.haiku) };

async function showList(app: App, isOpen: boolean): Promise<void> {
  // A chat that has just opened still moves, so the first click may miss.
  for (let tries = 0; tries < 5; tries++) {
    if ((await app.run(`${CONTROL}?.ariaExpanded === "true"`)) !== isOpen) await click(app, CONTROL);
    await Bun.sleep(500);
    if ((await app.run(`${CONTROL}?.ariaExpanded === "true"`)) === isOpen) return;
  }
  throw new Error(`The list of threads doesn't ${isOpen ? "open" : "close"}`);
}

/** The list says who asks and who is done; the chat has the news a moment later. */
const SETTLES_MS = 2_500;

async function shoot(app: App): Promise<void> {
  const album = new Album(app, "splitting");
  for (const thread of [notesFirst, linuxFirst]) {
    await tidyUp();
    await send(app, thread, thread.turns![0]!);
    await Bun.sleep(SETTLES_MS * 2);
  }
  await tellTheTimes(app, SPLITTING_THREADS);
  await app.look(FRAMES[0]!.window, "light");
  await showSidebar(app, false);
  await hideTheRestless(app);

  const takeBoth = async (name: string, look: Look & { isOpen: boolean; prepare?(): Promise<void> }): Promise<void> => {
    for (const frame of FRAMES) {
      await app.look(frame.window, "light");
      await showList(app, false);
      await toTheEnd(app, name);
      await showList(app, look.isOpen);
      await look.prepare?.();
      // A phone's list is longer than its place, and the answer is sent from its last line.
      await app.run(`${SUBMIT}?.scrollIntoView({ block: "end" })`);
      await album.take(name, frame, look);
    }
  };
  /** The question about the tone, with each of its answers picked, and the list closed. */
  const takeTones = async (name: string, spots: Spots): Promise<void> => {
    await takeBoth(`${name}-closed`, { isOpen: false, spots: { control: CONTROL } });
    await takeBoth(name, { isOpen: true, spots });
    for (const [id, label] of Object.entries(TONES)) await takeBoth(`${name}-${id}`, { isOpen: true, spots, prepare: () => click(app, tone(label)) });
  };
  const answer = async (...buttons: readonly string[]): Promise<void> => {
    // A narrow one folds the input away, and the list with it.
    await app.look(FRAMES[0]!.window, "light");
    // Closed first, because an open one still moves to its place in the new window.
    await showList(app, false);
    await showList(app, true);
    for (const button of buttons) {
      await click(app, button);
      await Bun.sleep(400);
    }
    await app.until(`!(${buttons.at(-1)})`, "the answer to be taken");
    await Bun.sleep(SETTLES_MS);
  };

  await open(app, notesFirst.id);
  await takeTones("both", { ...QUESTION, allow: ALLOW });
  await answer(tone(TONES.haiku), SUBMIT);
  await takeBoth("linux", { isOpen: true, spots: { control: CONTROL, allow: ALLOW } });
  await takeBoth("linux-closed", { isOpen: false, spots: { control: CONTROL } });
  await answer(ALLOW);
  await takeBoth("done", { isOpen: false, spots: { control: CONTROL } });

  await open(app, linuxFirst.id);
  await answer(ALLOW);
  await takeTones("notes", QUESTION);
  await answer(tone(TONES.haiku), SUBMIT);
  await takeBoth("done-linux-first", { isOpen: false, spots: { control: CONTROL } });
  await album.finish();
}

export const splitting: Scene = { threads: SPLITTING_THREADS, shoot };
