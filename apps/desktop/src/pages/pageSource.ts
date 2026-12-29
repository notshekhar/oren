/**
 * The HTML an agent hands over, made ready to keep: read from its file when it
 * gave a path, its local pictures put inside it (a page can load nothing by
 * address), and turned away for what would not work in a frame that grows to
 * fit it.
 */
import { readFile, stat } from "node:fs/promises";
import { extname, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const PAGE_MAX_BYTES = 2 * 1024 * 1024;
/** All of a page's pictures together. */
const PICTURES_MAX_BYTES = 20 * 1024 * 1024;

const PICTURE_TYPES: Readonly<Record<string, string>> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

export interface PageInput {
  readonly html?: string | undefined;
  readonly path?: string | undefined;
}

export async function readPage({ html, path }: PageInput): Promise<string> {
  // Some models fill the one they don't use with a space.
  const given = html?.trim() ? html : undefined;
  if ((given === undefined) === (path === undefined)) throw new Error("Pass exactly one of html or path.");
  const page = given ?? (await readPageFile(path!));
  if (Buffer.byteLength(page) > PAGE_MAX_BYTES) throw new Error("The page is over 2 MB. Draw less, or put big pictures in as local image files.");
  refuseViewportHeights(page);
  return withPictures(page);
}

async function readPageFile(path: string): Promise<string> {
  if (!isAbsolute(path) || !/\.html?$/i.test(path)) throw new Error("path must be the absolute path of an .html file.");
  return readFile(path, "utf8").catch(() => {
    throw new Error(`There is no file at ${path}.`);
  });
}

/** A length in vh (or a relative of it) where CSS has one: after `:`, `(`, a space, a comma or a sign. */
const VIEWPORT_HEIGHT = /[:(,\s*/+-]\d*\.?\d+(?:[sld]?v(?:h|b|max))(?=\s*[;}")',*/+-])/i;

/** The frame is as tall as the page, so a page as tall as its frame would grow forever. */
function refuseViewportHeights(page: string): void {
  const found = VIEWPORT_HEIGHT.exec(page)?.[0].slice(1);
  if (found) throw new Error(`The page uses ${found}, but its frame grows to fit it. Let the content set the height, or use pixels.`);
}

const PICTURE = /(<img\b[^>]*?\ssrc\s*=\s*)(?:"([^"]+)"|'([^']+)')/gi;

async function withPictures(page: string): Promise<string> {
  const sources = new Set([...page.matchAll(PICTURE)].map((match) => match[2] ?? match[3]!).filter((source) => !source.startsWith("data:")));
  if (sources.size === 0) return page;
  const inside = new Map<string, string>();
  let left = PICTURES_MAX_BYTES;
  for (const source of sources) {
    const picture = await readPicture(source, left);
    left -= picture.bytes.length;
    inside.set(source, `data:${picture.type};base64,${picture.bytes.toString("base64")}`);
  }
  return page.replace(PICTURE, (tag, before: string, double?: string, single?: string) => {
    const data = inside.get(double ?? single!);
    return data ? `${before}"${data}"` : tag;
  });
}

async function readPicture(source: string, maxBytes: number): Promise<{ type: string; bytes: Buffer }> {
  const path = source.startsWith("file://") ? fileURLToPath(source) : source;
  const type = PICTURE_TYPES[extname(path).toLowerCase()];
  if (!isAbsolute(path) || path.startsWith("//") || !type) {
    throw new Error(`The picture ${source.slice(0, 200)} can't load: pages have no network. Use the absolute path of a png, jpg, webp, gif or svg file.`);
  }
  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) throw new Error(`There is no picture at ${path}.`);
  if (info.size > maxBytes) throw new Error("The page's pictures are over 20 MB together. Use smaller ones.");
  return { type, bytes: await readFile(path) };
}
