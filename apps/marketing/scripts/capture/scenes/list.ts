/** The list of threads, while one of them works, asks, finishes and fails. */
import { Album } from "../album";
import type { App, Box, Size } from "../app";
import { part } from "../frames";
import { play, send, tellTheTimes } from "../play";
import { cycling, LIST_THREADS, MOMENTS } from "../world/listing";
import type { Scene } from "./scene";

const WINDOW: Size = { width: 1000, height: 600 };
/** Right of the bar of icons and under the title bar, for a list this wide. */
const listOf = (width: number, height: number): Box => ({ x: 46, y: 34, width: width - 1, height });
const LISTS = [part(WINDOW, listOf(400, 566)), part(WINDOW, listOf(350, 500), "-phone")];
/** Long enough for a command to have run for a few seconds. */
const A_WHILE_MS = 3_000;

/** As wide as somebody dragged it. The window reads that when it starts. */
async function widen(app: App, { width }: Box): Promise<void> {
  const inApp = Math.round((width + 1) / (await app.zoom()));
  await app.run(`localStorage.setItem("chat_thread_sidebar_width", "${inApp}")`);
  await app.reload();
  await app.until(`!!document.querySelector("[data-thread-row]")`, "the list");
}

async function shoot(app: App): Promise<void> {
  const album = new Album(app, "list");
  await play(app, LIST_THREADS);
  await app.look(WINDOW, "light");
  for (const frame of LISTS) {
    await widen(app, frame.clip);
    for (const [name, turn] of Object.entries(MOMENTS)) {
      await send(app, cycling, turn);
      await tellTheTimes(app, LIST_THREADS);
      await Bun.sleep(A_WHILE_MS);
      await album.take(name, frame);
      await app.call("session.cancel", { sessionId: cycling.id }).catch(() => undefined);
      await Bun.sleep(500);
    }
  }
  await album.finish();
}

export const list: Scene = { threads: LIST_THREADS, shoot };
