/**
 * Antigravity's checklist. It reports one only as calls of its `update_steps`
 * tool, never as ACP's `plan` (t3code reads it the same way), so without this
 * each change drew a raw tool row and the to-do panel stayed empty.
 */
import type { PlanEntryStatus } from "@agentclientprotocol/sdk";

import type { ToolCallFacts } from "./toolMap.js";

export const CHECKLIST_TOOL = "update_steps";

export interface ChecklistItem {
  readonly content: string;
  readonly status: PlanEntryStatus;
}

const STATUS: Readonly<Record<string, PlanEntryStatus>> = {
  pending: "pending",
  in_progress: "in_progress",
  done: "completed",
  completed: "completed",
};

/** The checklist a call sets, or null for any other call — another agent's tool of the same name included. */
export function checklistOf(facts: ToolCallFacts): ChecklistItem[] | null {
  if (facts.name !== CHECKLIST_TOOL) return null;
  const steps = (facts.rawInput as { steps?: unknown } | null | undefined)?.steps;
  if (!Array.isArray(steps)) return null;
  const items = steps.map(itemOf);
  return items.every((item) => item !== null) ? items : null;
}

function itemOf(step: unknown): ChecklistItem | null {
  const { title, status } = (step ?? {}) as { title?: unknown; status?: unknown };
  if (typeof title !== "string" || typeof status !== "string") return null;
  return { content: title, status: STATUS[status] ?? "pending" };
}
