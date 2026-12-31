import { afterEach, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { BundleIcon } from "./bundleIcon.js";

const PICTURES = join(import.meta.dir, "../../../web/public/app-icons");
const CAT = join(PICTURES, "o-cat.png");
const KEYCAP = join(PICTURES, "keycap.png");

const onMac = test.skipIf(process.platform !== "darwin");
const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function fixture() {
  const folder = mkdtempSync(join(tmpdir(), "oren-bundle-icon-"));
  folders.push(folder);
  const bundle = join(folder, "oren.app");
  const install = () => mkdirSync(join(bundle, "Contents"), { recursive: true });
  install();
  const kept = new Map<string, unknown>();
  const settings = { get: <T>(key: string) => kept.get(key) as T | undefined, set: (key: string, value: unknown) => void kept.set(key, value) };
  const update = () => {
    rmSync(bundle, { recursive: true });
    install();
  };
  /** Each start of oren has its own. */
  const start = () => new BundleIcon({ bundle, settings });
  return { icon: join(bundle, "Icon\r"), start, update };
}

onMac("the app keeps the picked icon, and gives it up for oren's own", async () => {
  const { icon, start } = fixture();
  await start().wear(CAT);
  expect(existsSync(icon)).toBe(true);
  await start().wear(null);
  expect(existsSync(icon)).toBe(false);
});

onMac("the next start leaves the icon alone, unless an update took it", async () => {
  const { icon, start, update } = fixture();
  await start().wear(CAT);
  const written = statSync(icon).mtimeMs;
  await start().wear(CAT);
  expect(statSync(icon).mtimeMs).toBe(written);
  update();
  await start().wear(CAT);
  expect(existsSync(icon)).toBe(true);
});

onMac("the last of several quick picks stays", async () => {
  const { icon, start } = fixture();
  const app = start();
  await Promise.all([app.wear(CAT), app.wear(KEYCAP), app.wear(null)]);
  expect(existsSync(icon)).toBe(false);
});

onMac("a bundle that can't be changed says so, and the next pick still works", async () => {
  const { icon, start } = fixture();
  const app = start();
  await expect(app.wear("/nowhere/none.png")).rejects.toThrow();
  await app.wear(CAT);
  expect(existsSync(icon)).toBe(true);
});
