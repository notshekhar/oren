/**
 * Calls that run without asking the person:
 *
 * - oren's own tools, whatever the agent. Claude's are allowed up front
 *   (agentSettings.ts, `allowedTools`); Codex asks over ACP before every MCP
 *   call ("Run a tool"), and this answers for oren's.
 * - Antigravity's checklist and its questions. It asks permission for both
 *   (measured on 1.6.4), so ticking off a step stopped the turn, and a question
 *   had to be allowed before it could be read.
 */
import type { RequestPermissionRequest, RequestPermissionResponse } from "@agentclientprotocol/sdk";

import { CHECKLIST_TOOL } from "../acp/checklistTool.js";
import { ANTIGRAVITY } from "../agents/registry.js";
import { OREN_SERVER_NAME } from "../mcp/host.js";

/** Antigravity's own tools that change nothing outside the thread. */
const ANTIGRAVITY_HARMLESS: ReadonlySet<string> = new Set([CHECKLIST_TOOL, "ask_question"]);

export interface AskedCall {
  /** The agent the call came from, whichever account it runs on. */
  readonly agentKind: string | undefined;
  /** The name the call is drawn under. */
  readonly toolName: string | undefined;
  readonly request: RequestPermissionRequest;
}

/** The answer for a call that needs none from the person, or null for any other. */
export function unaskedApproval({ agentKind, toolName, request }: AskedCall): RequestPermissionResponse | null {
  const harmless = agentKind === ANTIGRAVITY && ANTIGRAVITY_HARMLESS.has(request.toolCall.name ?? "");
  if (!harmless && !toolName?.startsWith(`${OREN_SERVER_NAME}__`)) return null;
  // Once, not "always": the grant stays with this call, so nothing else rides on it.
  const allow = request.options.find((option) => option.kind === "allow_once");
  return allow ? { outcome: { outcome: "selected", optionId: allow.optionId } } : null;
}
