/**
 * Pages agents show in the chat, served on `oren-page://`: the ones kept with
 * their thread's files, on this machine or another one, and those being
 * checked before they are shown (pagePreview.ts). Nothing else on disk has an
 * address here. Every answer carries the page policy, which also holds for a
 * page opened in a window of its own.
 */
import { PAGE_FILE, PAGE_SCHEME, PAGE_THIS_MACHINE } from "@oren/genui/page";
import { protocol, type CustomScheme } from "electron";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { PAGE_POLICY, pageDocument } from "../pages/pageDocument.js";
import type { ReadElsewhere } from "./imageProtocol.js";

/** Registered with the renderer's scheme: Electron takes all privileged schemes in one call. */
export const PAGE_SCHEME_PRIVILEGES: CustomScheme = {
  scheme: PAGE_SCHEME,
  privileges: { standard: true, secure: true },
};

/** Not a machine's id: those are UUIDs. */
const PREVIEW_HOST = "preview";

/** Pages being checked, by the path they are served at. */
const previews = new Map<string, string>();

/** Serves a page that isn't kept anywhere, until `release` is called. */
export function servePreview(html: string): { readonly url: string; readonly release: () => void } {
  const path = `/${randomUUID()}`;
  previews.set(path, html);
  return { url: `${PAGE_SCHEME}://${PREVIEW_HOST}${path}`, release: () => previews.delete(path) };
}

/** Call once the app is ready. */
export function handlePageScheme(readElsewhere: ReadElsewhere): void {
  protocol.handle(PAGE_SCHEME, async (request) => {
    const { host, pathname } = new URL(request.url);
    const html = await readServed(host, decodeURIComponent(pathname), readElsewhere).catch(() => null);
    if (html === null) return new Response(null, { status: 404 });
    return new Response(pageDocument(html), {
      headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": PAGE_POLICY },
    });
  });
}

async function readServed(host: string, path: string, readElsewhere: ReadElsewhere): Promise<string | null> {
  if (host === PREVIEW_HOST) return previews.get(path) ?? null;
  if (!PAGE_FILE.test(path)) return null;
  if (host === PAGE_THIS_MACHINE) return readFile(path, "utf8");
  const bytes = await readElsewhere(host, path);
  return bytes ? Buffer.from(bytes).toString("utf8") : null;
}
