/** Where things are. Everything a scene's app writes stays inside RIG, a folder of its own that is made anew each time. */
import { join } from "node:path";

/** Each scene has its own app, folder and port, so they can be taken side by side. */
export const SCENE = process.env.CAPTURE_SCENE ?? "";
export const DEBUG_PORT = Number(process.env.CAPTURE_PORT);

const RIGS = "/private/tmp/oren-shots";
export const RIG = join(RIGS, SCENE);
/** Where the two computers of the machines scene find each other (tailnet.ts). */
export const TAILNET_FOLDER = join(RIGS, "tailnet");
/** What the app takes this computer's name to be. */
export const MACHINE_NAME = process.env.MACHINE_NAME ?? "macbook";
export const TEAPOT = join(RIG, "teapot");
export const OREN_HOME = join(RIG, "oren");
export const DATABASE = join(OREN_HOME, "oren.db");
const PROGRAMS = join(RIG, "bin");
export const FAKE_AGENT = join(PROGRAMS, "loop");
export const BUN = join(PROGRAMS, "bun");
export const SHELL = join(PROGRAMS, "shell");
/** All the app may find: not Homebrew, or it would run the agents installed on this computer. */
export const PATH = `${PROGRAMS}:/usr/bin:/bin:/usr/sbin:/sbin`;
export const OREN = process.env.OREN_DESKTOP ?? join(import.meta.dir, "../../../desktop");
