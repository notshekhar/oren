/** A new thread is told to read two others and to start a third. */
import { Album } from "../album";
import type { App } from "../app";
import { type Frame, phone, wholeWindow } from "../frames";
import { click, labelled, sendIt, type } from "../hand";
import { hideTheRestless } from "../pictures";
import { play, toFinish } from "../play";
import { goTo, open, toTheEnd } from "../view";
import { ASK, READING_THREADS, settings } from "../world/reading";
import type { Scene } from "./scene";

const FRAMES = [wholeWindow(864, 600), phone(506)];
const mention = (id: string): string => `document.querySelector('[data-composer-item-id="context:thread:${id}"]')`;

/** By hand: oren names a thread after its first message, and this one is little but two mentions. */
const nameIt = (app: App): Promise<unknown> => app.call("session.rename", { sessionId: settings.id, name: settings.title });

async function shoot(app: App): Promise<void> {
  const album = new Album(app, "reading");
  await play(app, READING_THREADS);
  await app.look(FRAMES[0]!.window, "light");
  await hideTheRestless(app);
  // Nothing is in it yet, so there is no row to wait for.
  await goTo(app, `/primary/${settings.id}`);
  await Bun.sleep(1_000);
  await type(app, "Read @");
  await Bun.sleep(800);
  await album.takeEach("ask", FRAMES, { spots: { lid: mention("lid") } });
  await click(app, mention("lid"));
  await Bun.sleep(500);
  await type(app, "and @");
  await Bun.sleep(800);
  await album.takeEach("ask-both", FRAMES, { spots: { api: mention("api") } });
  await click(app, mention("api"));
  await Bun.sleep(500);
  await type(app, ASK);
  await Bun.sleep(500);
  await album.takeEach("written", FRAMES, { spots: { send: labelled("Send message") } });
  await sendIt(app);
  await Bun.sleep(800);
  await nameIt(app);
  await Bun.sleep(4_000);
  await toFinish(app, settings.id);
  await Bun.sleep(2_500);
  const started = await app.run(`window.loop.call("session.list", {}).then((all) => (all.sessions ?? all).find(({ name }) => name === "Build the settings page").id)`);
  // Its row in the list has the same words, so the last one it is.
  const card = (title: string): string => `[...document.querySelectorAll("button, a")].filter((e) => e.textContent.includes(${JSON.stringify(title)})).at(-1)`;
  const row = `document.querySelector('[data-thread-row="${settings.id}"]')`;
  const [wide, narrow] = FRAMES as [Frame, Frame];
  await album.takeEach("sent", FRAMES, { ready: () => toTheEnd(app, "sent"), spots: { lid: card("Design the lid"), api: card("Kettle API"), started: card("Build the settings page") } });
  for (const [name, id] of [["started", started], ["lid", "lid"], ["api", "api"]] as const) {
    await open(app, id);
    const look = { ready: () => toTheEnd(app, name) };
    await album.take(name, wide, { ...look, spots: { back: row } });
    await album.take(name, narrow, look);
  }
  await album.finish();
}

export const reading: Scene = { threads: READING_THREADS, shoot };
