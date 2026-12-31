/**
 * The versions an app had before the one it has now: each its code, its
 * pictures and what it was called, in `versions/<number>/` beside `code/`. The
 * data is not among them; there is one, and every version works on it.
 */
import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { AppVersion } from "@oren/genui/app";

import type { MiniAppFace, MiniAppRow } from "../store/miniApps.js";
import { AppFiles } from "./appFiles.js";

/** A person goes back to one that just worked, not to the first of fifty. */
const KEPT = 10;
const FACE_FILE = "face.json";

interface KeptFace {
  readonly face: MiniAppFace;
  /** When it became the app. */
  readonly at: number;
}

export class AppVersions {
  readonly #folder: string;

  constructor(app: AppFiles) {
    this.#folder = join(app.root, "versions");
  }

  /** The last one first. */
  async list(): Promise<AppVersion[]> {
    const numbers = await this.#numbers();
    return Promise.all(
      numbers.map(async (version) => {
        const { face, at } = await this.#face(version);
        return { version, name: face.name, at, pictures: this.#files(version).pictures };
      }),
    );
  }

  async read(version: number): Promise<{ readonly face: MiniAppFace; readonly files: AppFiles }> {
    if (!(await this.#numbers()).includes(version)) throw new Error(`Version ${version} is not kept any more.`);
    return { face: (await this.#face(version)).face, files: this.#files(version) };
  }

  /** Moves the app's code here, to make room for the next. Its pictures are copied: the app shows them until it has new ones. */
  async keep(app: AppFiles, { version, updatedAt, name, about, icon, color }: MiniAppRow): Promise<void> {
    const kept = this.#files(version);
    await kept.delete();
    await mkdir(kept.root, { recursive: true });
    await writeFile(join(kept.root, FACE_FILE), JSON.stringify({ face: { name, about, icon, color }, at: updatedAt } satisfies KeptFace));
    // One made before there were pictures, or whose pictures are gone, is still worth keeping.
    await Promise.all((["light", "dark"] as const).map((theme) => cp(app.pictures[theme], kept.pictures[theme]).catch(() => undefined)));
    await rename(app.code, kept.code);
    const tooOld = (await this.#numbers()).slice(KEPT);
    await Promise.all(tooOld.map((number) => rm(this.#files(number).root, { recursive: true, force: true })));
  }

  async #numbers(): Promise<number[]> {
    const names = await readdir(this.#folder).catch(() => []);
    return names.map(Number).filter(Number.isInteger).sort((a, b) => b - a);
  }

  async #face(version: number): Promise<KeptFace> {
    return JSON.parse(await readFile(join(this.#files(version).root, FACE_FILE), "utf8")) as KeptFace;
  }

  #files(version: number): AppFiles {
    return new AppFiles(join(this.#folder, String(version)));
  }
}
