/** What an app's address answers: the files in its `page/`, and its actions, which only its own page can ask for. */
import { extname } from "node:path";

import { APP_CALL_PATH } from "@oren/genui/app";

import { APP_HEADERS, appDocument, CALL_TYPE } from "./appDocument.js";
import type { MiniApps } from "./index.js";

const TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".csv": "text/csv; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

export type ServedApps = Pick<MiniApps, "call" | "pageFile">;

export function answerAppRequest(apps: ServedApps, request: Request): Promise<Response> {
  const { pathname, host } = new URL(request.url);
  return pathname === APP_CALL_PATH ? answerCall(apps, host, request) : servePage(apps, host, decodeURIComponent(pathname));
}

async function answerCall(apps: ServedApps, id: string, request: Request): Promise<Response> {
  try {
    if (request.method !== "POST" || request.headers.get("content-type") !== CALL_TYPE) throw new Error("Only the app's own page can use its actions.");
    const { action, input } = (await request.json()) as { action: string; input: unknown };
    const value = await apps.call(id, String(action), JSON.stringify(input));
    return new Response(`{"value":${value}}`, { headers: APP_HEADERS });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : String(error) }, { headers: APP_HEADERS });
  }
}

async function servePage(apps: ServedApps, id: string, pathname: string): Promise<Response> {
  const path = pathname === "/" ? "index.html" : pathname.slice(1);
  const bytes = await apps.pageFile(id, path).catch(() => null);
  const type = TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";
  if (!bytes) return new Response(null, { status: 404, headers: APP_HEADERS });
  const body = extname(path) === ".html" ? appDocument(bytes.toString("utf8")) : new Uint8Array(bytes);
  return new Response(body, { headers: { ...APP_HEADERS, "content-type": type } });
}
