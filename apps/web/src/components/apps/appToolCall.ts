/**
 * Reading the calls that make and use apps. For `app_save`, which app it saved. The tool's answer begins
 * with the app as JSON (desktop: mcp/tools/miniApps.ts), which each agent's
 * adapter hands on its own way — bare, fenced, or escaped inside more JSON.
 */
import { stringArg } from "../loop/orenToolParts";
import type { LoopToolEntry } from "../loop/loopEntry";

export const APP_SAVE_TOOL = "oren__app_save";
export const APP_RUN_TOOL = "oren__app_run";

const SAVED = /\{\\*"id\\*":\\*"([0-9a-f-]{36})\\*",.*?\\*"version\\*":(\d+)/;

export interface SavedApp {
  readonly id: string;
  readonly version: number;
}

/** The app a finished call saved, or null while it runs or when it didn't work. */
export function savedAppOf(tool: Pick<LoopToolEntry, "isPartial" | "isError" | "output">): SavedApp | null {
  if (tool.isPartial || tool.isError) return null;
  const [, id, version] = SAVED.exec(tool.output ?? "") ?? [];
  return id ? { id, version: Number(version) } : null;
}

/** What to call the app before it is saved: a change to one needn't say its name. */
export function appNameOf(tool: Pick<LoopToolEntry, "args">): string {
  return stringArg(tool.args, "name") || "the app";
}
