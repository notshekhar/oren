/**
 * A mini app on disk: `code/` (server.ts and page/), which an agent writes,
 * `data/`, which only the app does, and pictures of it. A draft has the same
 * shape in a folder of its own.
 */
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, extname, join, normalize, sep } from "node:path";

import type { AppPictures } from "@oren/genui/app";

import { SERVER_FILE } from "./appCode.js";

/** Windows lets go of an app's files a moment after its process is gone. */
const UNTIL_LET_GO = { maxRetries: 10, retryDelay: 100 };

export const PAGE_FILE = "page/index.html";
/** All of an app's code and pictures together. */
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_FILES = 200;

/** A plain relative path, inside the app: no `..`, no hidden files, nothing a file system reads its own way. */
const FILE_NAME = /^(?:[\w-][\w. -]*\/)*[\w-][\w. -]*$/;

/** An app's files by their path in `code/`; text as itself, a picture as its bytes. */
export type AppCode = Readonly<Record<string, Buffer>>;

/** Changes to them; null takes a file away. */
export type CodeChange = Readonly<Record<string, Buffer | null>>;

export class AppFiles {
  constructor(readonly root: string) {}

  get code(): string {
    return join(this.root, "code");
  }

  get database(): string {
    return join(this.root, "data", "app.db");
  }

  get pictures(): AppPictures {
    return { light: join(this.root, "light.png"), dark: join(this.root, "dark.png") };
  }

  async readCode(): Promise<AppCode> {
    const entries = await readdir(this.code, { recursive: true, withFileTypes: true }).catch(() => []);
    const files = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
    const read = await Promise.all(files.map(async (path) => [path.slice(this.code.length + 1).split(sep).join("/"), await readFile(path)] as const));
    return Object.fromEntries(read.sort(([a], [b]) => a.localeCompare(b)));
  }

  /** What server.ts can import: every script that isn't the page's. */
  async readModules(): Promise<Record<string, string>> {
    const code = await this.readCode();
    return Object.fromEntries(
      Object.entries(code).flatMap(([path, bytes]) => (/\.[jt]s$/.test(path) && !path.startsWith("page/") ? [[path, bytes.toString("utf8")]] : [])),
    );
  }

  /** One of the page's files, or null. */
  async readPageFile(path: string): Promise<Buffer | null> {
    const name = `page/${path}`;
    return isFileName(name) ? readFile(join(this.code, name)).catch(() => null) : null;
  }

  async writeCode(code: AppCode): Promise<void> {
    await mkdir(dirname(this.database), { recursive: true });
    for (const [path, bytes] of Object.entries(code)) {
      const file = join(this.code, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, bytes);
    }
  }

  /** Takes a copy of another app's data, for a draft to try things on. */
  async copyDataFrom(other: AppFiles): Promise<void> {
    // The journal is there when the app was killed mid-write; with it, SQLite undoes that in the copy too.
    for (const suffix of ["", "-journal"]) {
      if (await exists(other.database + suffix)) await copyFile(other.database + suffix, this.database + suffix);
    }
  }

  /** Puts a draft's code in place of this one's; the data stays. */
  async takeCodeFrom(draft: AppFiles): Promise<void> {
    await mkdir(dirname(this.database), { recursive: true });
    const before = `${this.code}.old`;
    await rm(before, { recursive: true, force: true, ...UNTIL_LET_GO });
    if (await exists(this.code)) await rename(this.code, before);
    await rename(draft.code, this.code);
    await rm(before, { recursive: true, force: true, ...UNTIL_LET_GO });
  }

  async takePicturesFrom(draft: AppFiles): Promise<void> {
    await Promise.all((["light", "dark"] as const).map((theme) => rename(draft.pictures[theme], this.pictures[theme])));
  }

  delete(): Promise<void> {
    return rm(this.root, { recursive: true, force: true, ...UNTIL_LET_GO });
  }
}

/** The code with a change made to it, checked. */
export function changedCode(code: AppCode, change: CodeChange): AppCode {
  const next: Record<string, Buffer> = { ...code };
  for (const [path, bytes] of Object.entries(change)) {
    if (!isFileName(path) || !(path.startsWith("page/") || /\.[jt]s$/.test(path))) {
      throw new Error(`${path} can't be a file of an app. It has ${SERVER_FILE}, other .ts files next to it, and page/ with everything the page loads.`);
    }
    if (bytes === null) delete next[path];
    else next[path] = bytes;
  }
  for (const needed of [SERVER_FILE, PAGE_FILE]) if (!next[needed]) throw new Error(`The app has no ${needed}.`);
  const sizes = Object.values(next).map((bytes) => bytes.length);
  if (sizes.length > MAX_FILES) throw new Error(`An app has at most ${MAX_FILES} files.`);
  if (sizes.reduce((sum, size) => sum + size, 0) > MAX_BYTES) throw new Error("The app is over 20 MB. Use smaller pictures.");
  return next;
}

function isFileName(path: string): boolean {
  return FILE_NAME.test(path) && normalize(path).split(sep).join("/") === path;
}

/** Whether a file is text an agent can read back. */
export function isTextFile(path: string): boolean {
  return [".ts", ".js", ".html", ".css", ".json", ".svg", ".txt", ".md", ".csv"].includes(extname(path));
}

async function exists(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null)) !== null;
}
