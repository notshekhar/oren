/** Mini apps for the renderer: what they are, starting one, and its log. Agents make them through oren's MCP server. */
import type { MiniApps } from "../../miniApps/index.js";
import { requireString, type HandlerTable } from "./table.js";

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
  };
}
