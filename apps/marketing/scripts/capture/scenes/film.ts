/** The same story as `limit`, filmed as it happens instead of in stills: for a video, not for the page. */
import type { App } from "../app";
import { Film } from "../film";
import { chatOnly, type Frame, PHONE_WIDTH, wholeWindow } from "../frames";
import { boxOf, click, INPUT, labelled, startingWith } from "../hand";
import { hideTheRestless } from "../pictures";
import { play, toFinish } from "../play";
import { open, showSidebar, toTheEnd, unfoldInput } from "../view";
import { asked, continued, filmed } from "../world/film";
import { CLAUDE_MODEL, hideCrampedBanner, inRail, modelRow } from "./limit";
import type { Scene } from "./scene";

interface Shape {
  readonly frame: Frame;
  /** Pixels for each of the window's: a video is watched closer than a page is. */
  readonly density: number;
  /** Done to the window before each picture. */
  readonly tidy: (app: App) => Promise<void>;
  /** Presses the handoff at the end, to see what was handed over. */
  readonly opensHandoff: boolean;
}

/** For a Short: the chat, as narrow as a phone. */
const UPRIGHT: Shape = { frame: chatOnly(PHONE_WIDTH, 410), density: 3, tidy: hideCrampedBanner, opensHandoff: false };
/** For a video: the whole window, which fills 1920 × 1080. */
const WIDE: Shape = { frame: wholeWindow(800, 450), density: 2.4, tidy: async () => {}, opensHandoff: true };

const KEY_MS = 45;
/** Long enough for whoever watches to see what changed. */
const A_LOOK_MS = 900;
/** The other agents in the picker, one after the other, before Codex is picked. */
const OTHERS = ["Google Antigravity", "Grok Build", "OpenCode", "loop"];

async function pressOn(app: App, film: Film, name: string, found: string): Promise<void> {
  await film.mark(name, await boxOf(app, found));
  await click(app, found);
}

async function typeSlowly(app: App, film: Film, name: string, text: string): Promise<void> {
  await unfoldInput(app);
  await app.run(`${INPUT}.focus()`);
  await film.mark(name);
  for (const letter of text) {
    await app.send("Input.insertText", { text: letter });
    await Bun.sleep(KEY_MS);
  }
  await Bun.sleep(A_LOOK_MS);
}

async function ask(app: App, film: Film, who: string, text: string): Promise<void> {
  await typeSlowly(app, film, `${who}-typing`, text);
  await pressOn(app, film, `${who}-sent`, labelled("Send message"));
  await Bun.sleep(A_LOOK_MS);
  await toFinish(app, filmed.id, text);
  await film.mark(`${who}-ends`);
  await Bun.sleep(2 * A_LOOK_MS);
}

async function pickCodex(app: App, film: Film): Promise<void> {
  await unfoldInput(app);
  await Bun.sleep(A_LOOK_MS);
  await pressOn(app, film, "picker", CLAUDE_MODEL);
  await Bun.sleep(A_LOOK_MS);
  for (const agent of [...OTHERS, "Codex"]) {
    await pressOn(app, film, `rail-${agent}`, inRail(agent));
    await Bun.sleep(A_LOOK_MS);
  }
  await pressOn(app, film, "pick", modelRow("6.1 Sol"));
  await Bun.sleep(A_LOOK_MS);
}

async function openHandoff(app: App, film: Film): Promise<void> {
  await pressOn(app, film, "handoff", startingWith("Context handoff"));
  await Bun.sleep(2 * A_LOOK_MS);
  await film.mark("handoff-open");
}

const shootAs = ({ frame, density, tidy, opensHandoff }: Shape) => async (app: App): Promise<void> => {
  await play(app, [filmed]);
  await app.look(frame.window, "dark", density);
  // The window has to settle into its new size before the list is where it belongs.
  await Bun.sleep(500);
  await showSidebar(app, false);
  await hideTheRestless(app);
  await open(app, filmed.id);
  await toTheEnd(app, filmed.id);
  const film = new Film(app, frame.clip, () => tidy(app));
  film.roll();
  await ask(app, film, "claude", asked.you);
  await pickCodex(app, film);
  await ask(app, film, "codex", continued.you);
  if (opensHandoff) await openHandoff(app, film);
  console.log(`film: ${await film.cut()}`);
};

export const film: Scene = { threads: [filmed], shoot: shootAs(UPRIGHT) };
export const filmWide: Scene = { threads: [filmed], shoot: shootAs(WIDE) };
