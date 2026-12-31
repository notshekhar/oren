/**
 * Mini apps for the window, of this machine or of another one showing them:
 * what they are, starting one, its log, its versions, and what its address answers
 * (miniApps/appServer.ts). Agents make them through oren's MCP server.
 */
import type { MiniApps } from "../../miniApps/index.js";
import { optionalString, requireString, type HandlerTable } from "./table.js";

export function miniAppHandlers(apps: MiniApps): HandlerTable {
  return {
    "app.list": () => apps.list(),
    "app.get": (params) => apps.get(requireString(params, "id")),
    // Answers with the app, failed or not: why it failed is on it.
    "app.start": async (params) => {
      const id = requireString(params, "id");
      await apps.start(id).catch(() => undefined);
      return apps.get(id);
    },
    "app.log": (params) => apps.log(requireString(params, "id")),
    // Plain bytes: a Buffer turns itself into an array of numbers on its way to JSON.
    "app.page": async (params) => {
      const bytes = await apps.pageFile(requireString(params, "id"), requireString(params, "path"));
      return bytes && new Uint8Array(bytes);
    },
    "app.call": (params) => apps.call(requireString(params, "id"), requireString(params, "action"), requireString(params, "input"), optionalString(params, "page") ?? null),
    "app.versions": (params) => apps.versions(requireString(params, "id")),
    "app.restore": (params) => apps.restore(requireString(params, "id"), Number(params["version"])),
    "app.delete": async (params) => {
      await apps.delete(requireString(params, "id"));
      return {};
    },
  };
}
