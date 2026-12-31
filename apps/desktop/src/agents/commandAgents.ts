/**
 * An agent the person adds by its command: any program that speaks ACP on
 * stdio and isn't in the registry. oren starts it and never installs, updates
 * or deletes it; its record sits with the registry's installs (registry.ts).
 */
import { accessSync, constants } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";

import type { Settings } from "../store/settings.js";
import { accountSlug } from "./accounts.js";
import { findOnPath } from "./findOnPath.js";
import { listAgents, recordInstall } from "./registry.js";

export interface CommandAgent {
  readonly name: string;
  /** A program on PATH, or the whole path of one; `~` is the home folder. */
  readonly command: string;
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
}

/** Keeps its ids apart from the registry's, whose agents may come under any name later. */
const ID_PREFIX = "custom-";

/** The file `command` names, or undefined when there is no such program. */
export function commandFile(command: string, path: string | undefined): string | undefined {
  const file = command.startsWith("~/") ? join(homedir(), command.slice(2)) : command;
  if (!isAbsolute(file)) return findOnPath(file, path);
  try {
    accessSync(file, constants.X_OK);
    return file;
  } catch {
    return undefined;
  }
}

/** Records the agent and gives its id; refused when there is nothing to run or the name is taken. */
export function addCommandAgent(settings: Settings, input: CommandAgent, path: string | undefined): string {
  const name = input.name.trim();
  const command = input.command.trim();
  if (!name) throw new Error("The agent needs a name");
  if (!command) throw new Error("Enter the command that starts the agent");
  if (!commandFile(command, path)) throw new Error(`There is no program ${command} on this computer`);
  const agents = listAgents(settings);
  if (agents.some((agent) => agent.name.toLowerCase() === name.toLowerCase())) throw new Error(`There is already an agent called ${name}`);
  const id = freeId(name, new Set(agents.map((agent) => agent.id)));
  recordInstall(settings, id, { distribution: "command", command, args: input.args, env: input.env, node: false, installedAt: Date.now(), name });
  return id;
}

/** `custom-my-agent`, then `custom-my-agent-2`. */
function freeId(name: string, taken: ReadonlySet<string>): string {
  const base = ID_PREFIX + (accountSlug(name) || "agent");
  let id = base;
  for (let suffix = 2; taken.has(id); suffix += 1) id = `${base}-${suffix}`;
  return id;
}
