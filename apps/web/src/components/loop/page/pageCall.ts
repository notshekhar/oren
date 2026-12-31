/**
 * Reading an `html_render` call: where the page it showed is kept. The tool
 * answers with the file's path (desktop: mcp/tools/pages.ts), which each
 * agent's adapter hands on its own way — bare, fenced, or inside JSON.
 */
import { pathToUrlPathname } from "@oren/genui/filePath";
import { PAGE_FILE, PAGE_SCHEME, PAGE_THIS_MACHINE } from "@oren/genui/page";

import type { LoopToolEntry } from "../loopEntry";

export const HTML_RENDER_TOOL = "oren__html_render";
export const HTML_PREVIEW_TOOL = "oren__html_preview";

/** Up to the first character that can't follow a path: a quote, a backslash of escaped JSON, a line's end. */
const PATHS = /(?:(?<![A-Za-z])[A-Za-z]:)?\/[^\n"'`\\]*?\.html/g;

/** The page a finished call showed, or null while it runs, when it failed, or for an answer without one. */
export function pagePathOf(tool: Pick<LoopToolEntry, "isPartial" | "isError" | "output">): string | null {
  if (tool.isPartial || tool.isError || !tool.output) return null;
  return tool.output.match(PATHS)?.findLast((path) => PAGE_FILE.test(path)) ?? null;
}

export function pageTitleOf(tool: Pick<LoopToolEntry, "args">): string {
  const { title } = tool.args;
  return typeof title === "string" && title.trim() ? title.trim() : "Page";
}

/** Where the frame loads a page from: the desktop serves it (window/pageProtocol.ts). `machineId` null is this one. */
export function pageUrl(path: string, machineId: string | null): string {
  return `${PAGE_SCHEME}://${machineId ?? PAGE_THIS_MACHINE}${pathToUrlPathname(path)}`;
}
