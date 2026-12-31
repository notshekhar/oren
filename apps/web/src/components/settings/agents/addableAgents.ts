/**
 * What "Add agent" offers and how each is added: another account of an agent
 * oren has, an agent from the ACP registry, or one started by a command.
 */
import type { AgentRow, RegistryAgentRow } from "../../../loop/agents";

export type AgentChoice =
  | { readonly kind: "account"; readonly agent: AgentRow }
  | { readonly kind: "registry"; readonly agent: RegistryAgentRow }
  | { readonly kind: "command" };

/** The registry's agents most people look for: offered as tiles, ahead of the search. */
const FEATURED = ["cursor", "opencode", "antigravity-acp", "grok-build", "github-copilot-cli"];

export interface AgentTile {
  readonly key: string;
  readonly choice: Exclude<AgentChoice, { kind: "command" }>;
  /** Where an agent oren already has stands; absent for one still to be added. */
  readonly status?: "Added" | "Not signed in" | "Off";
}

function statusOf(agent: AgentRow): NonNullable<AgentTile["status"]> {
  if (agent.state === "off") return "Off";
  return agent.state === "signed-out" ? "Not signed in" : "Added";
}

/** Every agent oren has, then the featured ones it doesn't. */
export function agentTiles(agents: readonly AgentRow[], registry: readonly RegistryAgentRow[]): AgentTile[] {
  const own = agents
    .filter((agent) => agent.account === undefined)
    .map((agent): AgentTile => ({ key: agent.id, choice: { kind: "account", agent }, status: statusOf(agent) }));
  const featured = FEATURED.flatMap((id) => registry.filter((agent) => agent.registryId === id && isAddable(agent)));
  return [...own, ...featured.map((agent): AgentTile => ({ key: agent.id, choice: { kind: "registry", agent } }))];
}

const isAddable = (agent: RegistryAgentRow): boolean => !agent.installed && agent.distribution !== undefined;

/** The tile picked at first: something there is still to do about, else the first. */
export function firstTile(tiles: readonly AgentTile[]): AgentTile | undefined {
  return tiles.find((tile) => tile.status !== "Added") ?? tiles[0];
}

/** The registry's other agents that run on this computer and match what was typed. */
export function moreAgents(registry: readonly RegistryAgentRow[], query: string): RegistryAgentRow[] {
  const needle = query.trim().toLowerCase();
  return registry.filter(
    (agent) =>
      isAddable(agent) &&
      (needle
        ? [agent.name, agent.registryId, agent.description ?? ""].some((text) => text.toLowerCase().includes(needle))
        : !FEATURED.includes(agent.registryId)),
  );
}

/** `Account 2`, or the next number no account of the agent has. */
export function suggestedAccountName(agents: readonly AgentRow[], agentId: string): string {
  const taken = new Set(agents.flatMap(({ account }) => (account?.agentId === agentId ? [account.name.toLowerCase()] : [])));
  let number = 2;
  while (taken.has(`account ${number}`)) number += 1;
  return `Account ${number}`;
}

/** A command as typed, `my-agent --mode "two words"`, in its parts. A backslash is a letter like any other: Windows paths have them. */
export function commandParts(line: string): string[] {
  const parts = line.match(/(?:"[^"]*"|'[^']*'|[^\s"'])+/g) ?? [];
  return parts.map((part) => part.replace(/"([^"]*)"|'([^']*)'/g, (_, double?: string, single?: string) => double ?? single ?? ""));
}
