/**
 * Local images in the chat — an image an agent generated, a markdown image
 * with a file path — served to the renderer on `oren-image://`.
 *
 * The renderer runs on `app://` under a policy that takes images only from
 * itself, `data:` and `blob:`, so a `file://` image never loads. This scheme
 * serves image files and nothing else: anything without an image extension is
 * not found. The web side builds the URLs (apps/web/src/lib/localImage.ts),
 * whose host says which machine has the file: `local`, or another one's id.
 */
import { isAbsolutePath, urlPathnameToPath } from "@oren/genui/filePath";
import { protocol, type CustomScheme } from "electron";
import { extname } from "node:path";

import type { SourceOn } from "../machines/source.js";

export const IMAGE_SCHEME = "oren-image";

/** Registered with the renderer's scheme: Electron takes all privileged schemes in one call. */
export const IMAGE_SCHEME_PRIVILEGES: CustomScheme = {
  scheme: IMAGE_SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true },
};

const IMAGE_TYPES: Readonly<Record<string, string>> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

const THIS_MACHINE = "local";

/** Call once the app is ready. */
export function handleImageScheme(sourceOn: SourceOn): void {
  protocol.handle(IMAGE_SCHEME, (request) => serveImage(request, sourceOn));
}

async function serveImage(request: Request, sourceOn: SourceOn): Promise<Response> {
  const { host, pathname } = new URL(request.url);
  const path = urlPathnameToPath(pathname);
  const type = IMAGE_TYPES[extname(path).toLowerCase()];
  if (!type || !isAbsolutePath(path)) return new Response(null, { status: 404 });
  const bytes = await sourceOn(host === THIS_MACHINE ? null : host).readFile(path).catch(() => null);
  return bytes ? new Response(new Uint8Array(bytes), { headers: { "content-type": type } }) : new Response(null, { status: 404 });
}
