/** A mini app beside the thread that made it, with every count of cups, before and after it learns to show the week. */
import { Album, type Spots } from "../album";
import type { App, Box, Size } from "../app";
import { part, PHONE_WIDTH, wholeWindow } from "../frames";
import { boxOf, click, labelled, startingWith, type } from "../hand";
import { buttonsInside, pressInside } from "../inside";
import { hideTheRestless } from "../pictures";
import { send, tellTheTimes } from "../play";
import { open, showSidebar, toTheEnd } from "../view";
import { dayOf } from "../world/day";
import { cups as thread } from "../world/made";
import type { Scene } from "./scene";

/** The narrowest that has room for an app beside the chat. */
const WINDOW: Size = { width: 981, height: 600 };
const BESIDE = wholeWindow(WINDOW.width, WINDOW.height);
/** The other frame is the small one on the card in the chat. */
export const APP = `[...document.querySelectorAll("iframe")].find((e) => e.getBoundingClientRect().x > innerWidth / 3)`;
const GOAL = 6;
/** What the days before today had, the newest first. */
export const DAYS_BEFORE = [4, 6, 3, 5, 2, 4];
const DAY_MS = 24 * 60 * 60_000;

export async function writeDown(app: App, daysAgo: number, cups: number): Promise<void> {
  const [{ id }] = await app.call("app.list", {});
  const day = dayOf(new Date(Number(await app.run("Date.now()")) - daysAgo * DAY_MS));
  await app.call("app.call", { id, action: "set_cups", input: JSON.stringify({ day, cups }) });
}

const cupSpots = async (app: App): Promise<Record<string, Box>> => Object.fromEntries((await buttonsInside(app, APP)).map((box, index) => [String(index + 1), box]));

/** The app alone, in a panel as narrow as a phone: shrunk to fit one, its small words can't be read. */
async function takeForPhone(app: App, album: Album, name: string, height: number): Promise<void> {
  await app.run(`${APP}.style.width = "${PHONE_WIDTH / (await app.zoom())}px"`);
  await Bun.sleep(200);
  const { x, y } = await boxOf(app, APP);
  await album.take(name, part(WINDOW, { x, y, width: PHONE_WIDTH, height }, "-phone"), { boxes: await cupSpots(app) });
  await app.run(`${APP}.style.width = ""`);
  await Bun.sleep(200);
}

/** With nothing drunk yet, and then after each tap on the next cup. */
async function drink(app: App, album: Album, name: string, phoneHeight: number, spots: Spots = {}): Promise<void> {
  for (let cups = 0; cups <= GOAL; cups++) {
    if (cups > 0) await pressInside(app, APP, cups - 1);
    await Bun.sleep(500);
    await album.take(`${name}-${cups}`, BESIDE, { boxes: await cupSpots(app), spots, ready: () => toTheEnd(app, name) });
    await takeForPhone(app, album, `${name}-${cups}`, phoneHeight);
  }
}

async function shoot(app: App): Promise<void> {
  const album = new Album(app, "cups");
  const [make, week] = thread.turns!;
  await send(app, thread, make!);
  for (const [index, count] of DAYS_BEFORE.entries()) await writeDown(app, index + 1, count);
  await tellTheTimes(app, [thread]);
  await app.look(WINDOW, "light");
  await showSidebar(app, false);
  await hideTheRestless(app);
  await open(app, thread.id);
  await click(app, startingWith("Cups", "button, a, [role=button]"));
  await app.until(`!!${APP}`, "the app");
  await Bun.sleep(2_000);
  await type(app, week!.you);
  await drink(app, album, "day", 225, { send: labelled("Send message") });
  await writeDown(app, 0, 0);
  await click(app, labelled("Send message"));
  await Bun.sleep(4_000);
  await drink(app, album, "week", 440);
  await album.finish();
}

export const cups: Scene = { threads: [thread], shoot };
