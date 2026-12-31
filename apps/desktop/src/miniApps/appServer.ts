/**
 * What an app's address answers: the files in its `page/`, and its actions,
 * which only its own page can ask for. The app runs on the machine its address
 * names, on its data there; this one or another, it is asked the same way.
 */
import { extname } from "node:path";

import { APP_CALL_PATH, appOfHost } from "@oren/genui/app";

import { APP_HEADERS, appDocument } from "./appDocument.js";
import { CALL_TYPE } from "./appPageScript.js";
import { bytesOf, type MachineSource, type SourceOn } from "../machines/source.js";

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

export function answerAppRequest(sourceOn: SourceOn, request: Request): Promise<Response> {
  const { pathname, host } = new URL(request.url);
  const { id, machineId } = appOfHost(host);
  const machine = sourceOn(machineId);
  return pathname === APP_CALL_PATH ? answerCall(machine, id, request) : servePage(machine, id, decodeURIComponent(pathname));
}

async function answerCall(machine: MachineSource, id: string, request: Request): Promise<Response> {
  try {
    if (request.method !== "POST" || request.headers.get("content-type") !== CALL_TYPE) throw new Error("Only the app's own page can use its actions.");
    const { action, input, page } = (await request.json()) as { action: string; input: unknown; page?: unknown };
    const value = await ask(machine, "app.call", { id, action: String(action), input: JSON.stringify(input), page: String(page ?? "") });
    return new Response(`{"value":${value}}`, { headers: APP_HEADERS });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : String(error) }, { headers: APP_HEADERS });
  }
}

/** An oren from before apps opened from another machine knows neither method. */
async function ask(machine: MachineSource, method: "app.call" | "app.page", params: Readonly<Record<string, string>>): Promise<unknown> {
  try {
    return await machine.call(method, params);
  } catch (error) {
    if (!(error instanceof Error && error.message.includes("Method not found"))) throw error;
    throw new Error("Update oren on the computer this app is on, to use it from here.", { cause: error });
  }
}

async function servePage(machine: MachineSource, id: string, pathname: string): Promise<Response> {
  const path = pathname === "/" ? "index.html" : pathname.slice(1);
  let bytes: Uint8Array | null;
  try {
    bytes = bytesOf(await ask(machine, "app.page", { id, path }));
  } catch (error) {
    return problemPage(error);
  }
  const type = TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";
  if (!bytes) return new Response(null, { status: 404, headers: APP_HEADERS });
  const body = extname(path) === ".html" ? appDocument(new TextDecoder().decode(bytes)) : new Uint8Array(bytes);
  return new Response(body, { headers: { ...APP_HEADERS, "content-type": type } });
}

/** Why there is no page, where the page would be: the machine it is on went away, or has an older oren. */
function problemPage(error: unknown): Response {
  const text = (error instanceof Error ? error.message : String(error)).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const body = appDocument(`<p style="margin: 40vh auto 0; max-width: 40ch; text-align: center; color: var(--muted-foreground)">${text}</p>`);
  return new Response(body, { status: 404, headers: { ...APP_HEADERS, "content-type": TYPES[".html"]! } });
}
