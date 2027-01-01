/** Turns what the app shows into the page's pictures: public/shots/, and what the page must know about them in src/shots/. */
import { mkdir, readdir, rm } from "node:fs/promises";
import { homedir, tmpdir, userInfo } from "node:os";
import { basename, dirname, join } from "node:path";
import { $ } from "bun";
import type { App, Box, Theme } from "./app";
import { RIG } from "./places";

const ROOT = join(import.meta.dir, "../..");
export const THEMES: readonly Theme[] = ["light", "dark"];
/** Of 100. Below this the small grey text gets smudges. */
const QUALITY = 88;

/** Nothing of the person at this computer may be in a picture, not in a tooltip or a title either. */
export async function refusePersonalData(app: App, name: string): Promise<void> {
  const text = await app.run(`document.body.innerText + [...document.querySelectorAll("[title], [aria-label]")].map((e) => (e.title || "") + e.ariaLabel).join()`);
  for (const secret of [homedir(), basename(homedir()), userInfo().username]) {
    if (text.toLowerCase().includes(secret.toLowerCase())) throw new Error(`${name} shows "${secret}"`);
  }
}

/**
 * No text cursor and no scrollbar: they are there one moment and gone the next.
 * Once per page load and before any scrolling, because the chat measures itself again after it.
 */
export const hideTheRestless = (app: App): Promise<void> => app.run(`document.head.append(Object.assign(document.createElement("style"), {
  textContent: "* { caret-color: transparent !important } ::-webkit-scrollbar { display: none } [class*='w-[2px]'].bg-foreground { display: none !important }",
}))`);

/** oren shows where a project is. This one is in a folder for pictures, which would only puzzle whoever sees it. Any other text is left alone, or the input would close its menu. */
const nameTheFolder = (app: App): Promise<void> => app.run(`(() => {
  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const rig = ${JSON.stringify(RIG)};
  while (words.nextNode()) if (words.currentNode.data.includes(rig)) words.currentNode.data = words.currentNode.data.replace(rig, "/Users/you");
})()`);

export async function save(app: App, name: string, clip?: Box): Promise<void> {
  await refusePersonalData(app, name);
  await nameTheFolder(app);
  const png = join(tmpdir(), `oren-shot-${process.pid}.png`);
  const webp = join(ROOT, "public/shots", `${name}.webp`);
  await mkdir(dirname(webp), { recursive: true });
  await Bun.write(png, await app.picture(clip));
  await $`cwebp -quiet -preset text -q ${QUALITY} -m 6 -sharp_yuv ${png} -o ${webp}`;
  await Bun.file(png).delete();
}

/** Pictures from before that the scene no longer takes would still be served. */
async function removeOthers(section: string, taken: readonly string[]): Promise<void> {
  const folder = join(ROOT, "public/shots", section);
  const files = new Set(taken.flatMap((name) => THEMES.map((theme) => `${name}-${theme}.webp`)));
  for (const file of await readdir(folder)) if (!files.has(file)) await rm(join(folder, file));
}

export async function saveFacts(name: string, facts: object): Promise<void> {
  await removeOthers(name, Object.keys(facts));
  await Bun.write(join(ROOT, "src/shots", `${name}.json`), `${JSON.stringify(facts, null, 1)}\n`);
}
