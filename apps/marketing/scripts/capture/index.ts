/**
 * `bun run capture`: takes every picture of the app on the page again. `bun run capture limit read`: those of these scenes.
 * Needs oren built (`bun run build` at the top of the repository), and cwebp.
 */
import { join } from "node:path";
import { PAGE_SCENES, SCENES } from "./scenes";

const FIRST_PORT = 47911;
/** Each is a whole Electron app; more of them at once make each other late. */
const AT_ONCE = 3;

const names = Object.keys(SCENES);
const wanted = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PAGE_SCENES);
const unknown = wanted.filter((name) => !names.includes(name));
if (unknown.length > 0) throw new Error(`No scene called ${unknown.join(", ")}. There are ${names.join(", ")}.`);

async function take(name: string): Promise<boolean> {
  const started = performance.now();
  const env = { ...process.env, CAPTURE_SCENE: name, CAPTURE_PORT: String(FIRST_PORT + names.indexOf(name)) };
  const isDone = (await Bun.spawn([process.execPath, join(import.meta.dir, "take.ts")], { env, stdout: "inherit", stderr: "inherit" }).exited) === 0;
  console.log(`${name}: ${isDone ? "taken" : "FAILED"} after ${Math.round((performance.now() - started) / 1000)} s`);
  return isDone;
}

const waiting = [...wanted];
const results: boolean[] = [];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let name = waiting.shift(); name; name = waiting.shift()) results.push(await take(name));
}));
process.exit(results.every(Boolean) ? 0 : 1);
