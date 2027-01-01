/** The first screen: the whole window with each thread open, before and after the unread one is read. */
import { Album, type Spots } from "../album";
import type { App } from "../app";
import { phone, wholeWindow } from "../frames";
import { hideTheRestless } from "../pictures";
import { play } from "../play";
import { open, toTheEnd } from "../view";
import { TEAPOT_THREADS } from "../world/teapot";
import type { Scene } from "./scene";

const WINDOW = wholeWindow(864, 700);
/** So high that each picture begins with a message, yours or the agent's. */
const PHONE = phone(450);
/** The running commands should look like they have been at it. */
const A_WHILE_MS = 8_000;

const UNREAD = "coffee";
const opened = TEAPOT_THREADS.filter(({ turns, live }) => turns || live).map(({ id }) => id);

/** The rows of the threads that can be opened and are in sight, to put a button over each. */
async function rowsInSight(app: App): Promise<Spots> {
  const ids: string[] = await app.run(`[...document.querySelectorAll("[data-thread-row]")].filter((row) => row.getBoundingClientRect().top < innerHeight - 20).map((row) => row.dataset.threadRow)`);
  return Object.fromEntries(ids.filter((id) => opened.includes(id)).map((id) => [id, `document.querySelector('[data-thread-row="${id}"]')`]));
}

async function shoot(app: App): Promise<void> {
  const album = new Album(app, "hero");
  await play(app, TEAPOT_THREADS);
  await app.look(WINDOW.window, "light");
  await hideTheRestless(app);
  await Bun.sleep(A_WHILE_MS);
  const shootWindow = async (id: string, name: string): Promise<void> => {
    await open(app, id);
    await album.take(name, WINDOW, { spots: await rowsInSight(app), ready: () => toTheEnd(app, name) });
  };
  // Opening the unread one reads it, so what still has the mark comes first.
  const others = opened.filter((id) => id !== UNREAD);
  for (const id of others) await shootWindow(id, `${id}-new`);
  await shootWindow(UNREAD, UNREAD);
  for (const id of others) await shootWindow(id, id);

  await app.look(PHONE.window, "light");
  for (const id of opened) {
    await open(app, id);
    await album.take(id, PHONE, { ready: () => toTheEnd(app, id) });
  }
  await album.finish();
}

export const hero: Scene = { threads: TEAPOT_THREADS, shoot };
