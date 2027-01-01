/** Claude's plan is used up. The picker, every agent in it, and how each of them carries on. */
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { Album, type Spots } from "../album";
import type { App } from "../app";
import { phone, wholeWindow } from "../frames";
import { click, clearInput, labelled, press, sendIt, startingWith, type } from "../hand";
import { hideTheRestless } from "../pictures";
import { TEAPOT } from "../places";
import { playApart, toFinish } from "../play";
import { open, showSidebar, toTheEnd, unfoldInput } from "../view";
import { continuedBy, LIMIT_THREADS, limited, SUCCESSORS, type Successor } from "../world/limit";
import type { Scene } from "./scene";

const FRAMES = [wholeWindow(780, 580), phone(480)];

const RAIL: Readonly<Record<string, string>> = { claude: "Claude Code", codex: "Codex", opencode: "OpenCode", antigravity: "Google Antigravity", grok: "Grok Build", loop: "loop" };
export const inRail = (name: string): string => `[...document.querySelectorAll("[data-model-picker-provider] [aria-label]")].find((e) => e.ariaLabel === ${JSON.stringify(name)})`;
const railSpots: Spots = Object.fromEntries(Object.entries(RAIL).map(([agent, name]) => [agent, inRail(name)]));
const railOf = ({ name }: Successor): string => (name === "Antigravity" ? "Google Antigravity" : name);
export const modelRow = (name: string): string => startingWith(name, "[role=option]");
const rowOf = ({ agent, modelName }: Successor): string => modelRow(agent === "opencode" ? `OpenCode / ${modelName}` : modelName);
const nameOnPage = ({ name }: Successor): string => name.split(" ")[0]!.toLowerCase();
const modelButton = (name: string): string => `[...document.querySelectorAll("button")].filter((e) => e.textContent.includes(${JSON.stringify(name)})).at(-1)`;

/** In a window as narrow as a phone oren draws this banner over itself. No phone runs oren, so the narrow pictures do without it. */
export const hideCrampedBanner = (app: App): Promise<void> => app.run(`(() => {
  const words = [...document.querySelectorAll("button")].find((e) => e.textContent.trim() === "Snooze until reset");
  let banner = words;
  while (banner && !banner.textContent.includes("Usage limit reached")) banner = banner.parentElement;
  if (!document.getElementById("cramped")) document.head.append(Object.assign(document.createElement("style"), { id: "cramped", textContent: "@media (max-width: 500px) { [data-cramped] { display: none !important } }" }));
  if (banner) banner.dataset.cramped = "";
})()`);

export const CLAUDE_MODEL = modelButton("Opus");

async function readyToType(app: App, id: string): Promise<void> {
  await unfoldInput(app);
  await hideCrampedBanner(app);
  await toTheEnd(app, id);
}

async function openPicker(app: App, agent: string): Promise<void> {
  await unfoldInput(app);
  await hideCrampedBanner(app);
  await click(app, CLAUDE_MODEL);
  await Bun.sleep(500);
  await click(app, inRail(agent));
  await Bun.sleep(400);
}

/** The picker at this agent's models, the model picked, a sentence typed and sent, and the answer. */
async function shootSuccessor(app: App, album: Album, successor: Successor): Promise<void> {
  const name = nameOnPage(successor);
  const id = continuedBy(successor);
  await app.look(FRAMES[0]!.window, "light");
  await open(app, id);
  for (const frame of FRAMES) {
    await app.look(frame.window, "light");
    await toTheEnd(app, id);
    await openPicker(app, railOf(successor));
    await album.take(`pick-${name}`, frame, { spots: { ...railSpots, model: rowOf(successor), close: CLAUDE_MODEL } });
    if (frame === FRAMES.at(-1)) await click(app, rowOf(successor));
    else await press(app, "Escape");
    await Bun.sleep(400);
  }
  await type(app, successor.turn.you);
  await album.takeEach(`typed-${name}`, FRAMES, { spots: { send: labelled("Send message") }, ready: () => readyToType(app, id) });
  await sendIt(app);
  await Bun.sleep(1_500);
  await toFinish(app, id);
  await Bun.sleep(1_200);
  await album.takeEach(`after-${name}`, FRAMES, { ready: () => toTheEnd(app, id) });
}

async function shoot(app: App): Promise<void> {
  const album = new Album(app, "limit");
  await playApart(app, LIMIT_THREADS);
  await app.look(FRAMES[0]!.window, "light");
  await showSidebar(app, false);
  await hideTheRestless(app);
  await open(app, limited.id);
  for (const frame of FRAMES) {
    await album.take("limit", frame, { spots: { open: CLAUDE_MODEL }, ready: () => readyToType(app, limited.id) });
    await openPicker(app, "Claude Code");
    await album.take("pick-claude", frame, { spots: { ...railSpots, close: CLAUDE_MODEL } });
    await press(app, "Escape");
    await Bun.sleep(300);
  }
  for (const successor of SUCCESSORS) {
    await clearInput(app);
    await shootSuccessor(app, album, successor);
    // The next one finds what Claude left, not what this one added.
    await rm(join(TEAPOT, "test/pot.test.ts"));
  }
  await album.finish();
}

export const limit: Scene = { threads: LIMIT_THREADS, shoot };
