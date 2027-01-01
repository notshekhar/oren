/** Two computers with oren, and a third that is off: the picker, and what the window shows of each. */
import { join } from "node:path";
import { Album } from "../album";
import type { App, Size } from "../app";
import { part, wholeWindow } from "../frames";
import { click, labelled } from "../hand";
import { hideTheRestless } from "../pictures";
import { play } from "../play";
import { open, toTheEnd } from "../view";
import { NEAR_THREADS } from "../world/near";
import type { Scene } from "./scene";

const WINDOW: Size = { width: 780, height: 600 };
/** A narrow window makes the list narrow too. */
const WIDE: Size = { width: 1000, height: 600 };
const SIDEBAR_WIDTH = 270;
/** The same on a picture, up to its edge. */
const LIST_WIDTH = 245;
/** On a phone the list alone, since that is where a computer is picked. */
const FRAMES = [wholeWindow(WINDOW.width, WINDOW.height), part(WIDE, { x: 46, y: 34, width: LIST_WIDTH, height: 400 }, "-phone")];

/** One that is on, and one that was. */
const LINUX = { name: "linux-box", port: 47931 };
const ATTIC = { name: "attic-pi", port: 47932 };
const PICKER = labelled("Machine:");
const row = (name: string): string => `[...document.querySelectorAll("[role=menuitemradio]")].find((e) => e.innerText.includes(${JSON.stringify(name)}))`;
const ROWS = { picker: PICKER, here: row("This machine"), linux: row(LINUX.name), attic: row(ATTIC.name) };

/** Its own program with its own window, as it would be. It says its pairing code when it is ready. */
function start({ name, port }: typeof LINUX): { code: Promise<string>; stop(): Promise<unknown> } {
  const far = Bun.spawn([process.execPath, join(import.meta.dir, "../far.ts")], { env: { ...process.env, CAPTURE_SCENE: name, CAPTURE_PORT: String(port), MACHINE_NAME: name }, stdin: "pipe", stdout: "pipe", stderr: "inherit" });
  const readCode = async (): Promise<string> => {
    for await (const line of far.stdout) return new TextDecoder().decode(line).trim();
    throw new Error("The other computer didn't start");
  };
  return { code: readCode(), stop: async () => (far.stdin.end(), far.exited) };
}

const isAt = (name: string, wanted: string): string => `window.loop.call("machines.status", {}).then(({ machines }) => machines.some(({ name, state }) => name === "${name}" && state === "${wanted}"))`;

async function pair(app: App, name: string, code: string): Promise<void> {
  await app.call("machines.add", { host: `oren-${name}`, code });
  await app.until(isAt(name, "online"), name);
}

async function pick(app: App, name: string): Promise<void> {
  await click(app, PICKER);
  await Bun.sleep(500);
  await click(app, row(name));
  await Bun.sleep(1_500);
}

async function shoot(app: App): Promise<void> {
  const album = new Album(app, "machines");
  const linux = start(LINUX);
  const attic = start(ATTIC);
  try {
    await app.run(`localStorage.setItem("chat_thread_sidebar_width", "${SIDEBAR_WIDTH}")`);
    const [linuxCode, atticCode] = await Promise.all([linux.code, attic.code, play(app, NEAR_THREADS)]);
    await pair(app, LINUX.name, linuxCode);
    await pair(app, ATTIC.name, atticCode);
    // Once looked at, oren remembers what was there.
    await app.look(WINDOW, "light");
    await pick(app, ATTIC.name);
    await Bun.sleep(1_500);
    await pick(app, "This machine");
    await attic.stop();
    await app.until(isAt(ATTIC.name, "offline"), "the attic to go dark");
    await app.look(WINDOW, "light");
    await hideTheRestless(app);

    /** With the picker closed and open. */
    const takeBoth = async (name: string, ready?: () => Promise<void>): Promise<void> => {
      await album.takeEach(name, FRAMES, { spots: { picker: PICKER }, ...(ready && { ready }) });
      await click(app, PICKER);
      await Bun.sleep(500);
      await album.takeEach(`${name}-open`, FRAMES, { spots: ROWS });
      await click(app, PICKER);
      await Bun.sleep(500);
    };
    await open(app, "ship");
    await takeBoth("here", () => toTheEnd(app, "ship"));
    await pick(app, LINUX.name);
    await click(app, `[...document.querySelectorAll("[data-thread-row]")].find((e) => e.innerText.includes("Boil it"))`);
    await Bun.sleep(2_000);
    await takeBoth("linux", () => toTheEnd(app, "soak"));
    await pick(app, ATTIC.name);
    await takeBoth("attic");
    await album.finish();
  } finally {
    await Promise.all([linux.stop(), attic.stop()]);
  }
}

export const machines: Scene = {
  threads: NEAR_THREADS,
  prepare: ({ settings }) => settings.set("machines.tailscale", true),
  shoot,
};
