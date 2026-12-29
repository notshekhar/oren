/**
 * Agents that speak ACP themselves and that the person installs, not oren:
 * loop (`loop acp`). One is offered while its program is on the PATH, runs
 * from there, and is updated the person's own way.
 *
 * Looked for when oren starts and when Settings → Agents checks the agents,
 * so installing loop needs no restart.
 */
import { findOnPath } from "./findOnPath.js";
import type { AgentSpec } from "./registry.js";

/** loop, whose tools the renderer's rows are named after (acp/toolMap.ts). */
export const LOOP = "loop";

interface LocalAgent {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** The program looked for, and what makes it speak ACP on stdio. */
  readonly program: string;
  readonly args: readonly string[];
}

const LOCAL_AGENTS: readonly LocalAgent[] = [
  { id: LOOP, name: "loop", description: "The loop coding agent, with its own models and settings.", program: "loop", args: ["acp"] },
];

let found: readonly AgentSpec[] = [];

/** Looks for each one on `path`; the ids of those that came, went or moved since the last look. */
export function detectLocalAgents(path: string | undefined): string[] {
  const before = found;
  found = LOCAL_AGENTS.flatMap(({ id, name, description, program, args }): AgentSpec[] => {
    const command = findOnPath(process.platform === "win32" ? `${program}.exe` : program, path);
    return command ? [{ id, name, description, builtin: false, program: { command, args } }] : [];
  });
  const commandIn = (list: readonly AgentSpec[], id: string) => list.find((spec) => spec.id === id)?.program?.command;
  return LOCAL_AGENTS.map(({ id }) => id).filter((id) => commandIn(before, id) !== commandIn(found, id));
}

/** The ones on this computer, as last looked for. */
export function localAgents(): readonly AgentSpec[] {
  return found;
}
