/**
 * The command that starts an agent's adapter.
 *
 * Adapters are Node scripts, and both re-run whatever runtime started them
 * (`process.execPath`) for their own children. Electron can stand in for
 * Node (`ELECTRON_RUN_AS_NODE=1`), but that variable is inherited by every
 * command the agent then runs — an agent asked to `electron .` a project
 * would start Node instead. So the user's own `node` comes first, and
 * Electron-as-Node is the fallback for a machine without one.
 */
import { commandFile } from "./commandAgents.js";
import { agentEnvironment } from "./environment.js";
import { findOnPath } from "./findOnPath.js";
import { adapterEntry, type AgentSpec } from "./registry.js";

export interface Launch {
  readonly command: string;
  readonly args: readonly string[];
  readonly env: NodeJS.ProcessEnv;
}

/** Runs a Node script with the user's node, or Electron standing in for it. */
function nodeLaunch(script: string, args: readonly string[], env: NodeJS.ProcessEnv): Launch {
  const node = findOnPath("node", env["PATH"]);
  if (node) return { command: node, args: [script, ...args], env };
  return { command: process.execPath, args: [script, ...args], env: { ...env, ELECTRON_RUN_AS_NODE: "1" } };
}

/** How to start `spec`'s ACP adapter: the person's own program, an installed release, else the bundled one. */
export function adapterLaunch(spec: AgentSpec, env: NodeJS.ProcessEnv = agentEnvironment()): Launch {
  if (spec.program) return { command: spec.program.command, args: [...spec.program.args], env };
  const installed = spec.installed;
  if (!installed) return nodeLaunch(adapterEntry(spec), [], env);
  const merged = { ...env, ...installed.env };
  if (installed.node) return nodeLaunch(installed.command, installed.args, merged);
  if (installed.distribution === "uvx") {
    const uvx = findOnPath("uvx", env["PATH"]);
    if (!uvx) throw new Error(`${spec.name} needs uv (https://docs.astral.sh/uv/) — uvx is not on PATH`);
    return { command: uvx, args: [...installed.args], env: merged };
  }
  if (installed.distribution === "command") {
    const file = commandFile(installed.command, env["PATH"]);
    if (!file) throw new Error(`${spec.name} can't start: there is no program ${installed.command} on this computer`);
    return { command: file, args: [...installed.args], env: merged };
  }
  return { command: installed.command, args: [...installed.args], env: merged };
}

/**
 * The command a terminal sign-in method runs (ACP `AuthMethodTerminal`): the
 * agent's own launch, with the method's arguments and variables added.
 */
export function terminalAuthLaunch(
  spec: AgentSpec,
  method: { readonly args?: readonly string[]; readonly env?: Readonly<Record<string, string>> },
  env: NodeJS.ProcessEnv = agentEnvironment(),
): Launch {
  const base = adapterLaunch(spec, env);
  return { command: base.command, args: [...base.args, ...(method.args ?? [])], env: { ...base.env, ...method.env } };
}
