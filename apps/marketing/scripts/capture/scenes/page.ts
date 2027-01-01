/** An answer that is a page inside the chat, before and after one of its buttons is pressed. */
import { Album } from "../album";
import type { App } from "../app";
import { chatOnly, type Frame, phone } from "../frames";
import { buttonsInside, pressInside, startWholeInside } from "../inside";
import { hideTheRestless } from "../pictures";
import { playApart, tidyUp, toFinish } from "../play";
import { FADE, open, showSidebar, toTheEnd } from "../view";
import { answeredWith, askedPage, PAGE_THREADS, REMEDIES } from "../world/made";
import type { Scene } from "./scene";

const COLUMN = chatOnly(460, 640);
const FRAMES = [COLUMN, phone(640)];

const PAGE = `[...document.querySelectorAll("iframe")].find((e) => e.getBoundingClientRect().height > 100)`;
/** The page is measured after it is drawn, and the chat moves with it. */
const SETTLES_MS = 2_000;

/** The answer, and above it as much of the page as there is room for. */
async function showTheAnswer(app: App, id: string, { clip }: Frame): Promise<void> {
  await toTheEnd(app, id);
  await startWholeInside(app, PAGE, ".row, p, button", clip.y / (await app.zoom()) + FADE);
}

async function shoot(app: App): Promise<void> {
  const album = new Album(app, "page");
  await playApart(app, PAGE_THREADS);
  await app.look(COLUMN.window, "light");
  await showSidebar(app, false);
  await hideTheRestless(app);
  await open(app, askedPage.id);
  for (const frame of FRAMES) {
    await app.look(frame.window, "light");
    await toTheEnd(app, askedPage.id);
    await Bun.sleep(SETTLES_MS);
    const boxes = await buttonsInside(app, PAGE);
    await album.take("asked", frame, { boxes: Object.fromEntries(boxes.map((box, index) => [String(index), box])), ready: () => toTheEnd(app, askedPage.id) });
  }
  for (const index of REMEDIES.keys()) {
    const id = answeredWith(index);
    await tidyUp();
    await app.look(COLUMN.window, "light");
    await open(app, id);
    await toTheEnd(app, id);
    await Bun.sleep(SETTLES_MS);
    await pressInside(app, PAGE, index);
    await app.until(`document.body.innerText.includes("next build took")`, `the answer to ${REMEDIES[index]}`);
    await toFinish(app, id);
    await Bun.sleep(1_500);
    for (const frame of FRAMES) await album.take(`picked-${index}`, frame, { ready: () => showTheAnswer(app, id, frame) });
  }
  await album.finish();
}

export const page: Scene = { threads: PAGE_THREADS, shoot };
