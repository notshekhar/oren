import { describe, expect, it } from "vitest";

import type { AgentRow, RegistryAgentRow } from "../../../loop/agents";
import { agentTiles, commandParts, firstTile, moreAgents, suggestedAccountName } from "./addableAgents";

const agent = (id: string, state: AgentRow["state"], account?: string): AgentRow =>
  ({ id: account ? `${id}--${account}` : id, name: id, state, ...(account ? { account: { agentId: id, name: account, env: {} } } : {}) }) as AgentRow;
const listed = (registryId: string, more: Partial<RegistryAgentRow> = {}): RegistryAgentRow => ({
  id: registryId, registryId, name: registryId, version: "1.0.0", distribution: "npx", installed: false, ...more,
});

describe("what Add agent offers", () => {
  const agents = [agent("claude-code", "ready"), agent("claude-code", "ready", "Work"), agent("codex-cli", "signed-out"), agent("opencode", "off")];
  const registry = [listed("goose"), listed("opencode", { installed: true }), listed("cursor"), listed("mac-only", { distribution: undefined as never })];

  it("shows oren's own agents with where they stand, then the featured ones it doesn't have", () => {
    expect(agentTiles(agents, registry).map(({ key, status }) => [key, status])).toEqual([
      ["claude-code", "Added"],
      ["codex-cli", "Not signed in"],
      ["opencode", "Off"],
      ["cursor", undefined],
    ]);
  });

  it("starts at the first one there is something to do about", () => {
    expect(firstTile(agentTiles(agents, registry))?.key).toBe("codex-cli");
    expect(firstTile(agentTiles([agent("claude-code", "ready")], []))?.key).toBe("claude-code");
  });

  it("lists the rest below, without what is above or can't run here; a search looks through all", () => {
    expect(moreAgents(registry, "").map(({ id }) => id)).toEqual(["goose"]);
    expect(moreAgents(registry, "CURS").map(({ id }) => id)).toEqual(["cursor"]);
    expect(moreAgents(registry, "mac")).toEqual([]);
  });

  it("suggests an account name nobody has yet", () => {
    expect(suggestedAccountName(agents, "claude-code")).toBe("Account 2");
    expect(suggestedAccountName([...agents, agent("claude-code", "ready", "account 2")], "claude-code")).toBe("Account 3");
  });
});

describe("a typed command", () => {
  it("splits at spaces outside quotes and keeps a Windows path whole", () => {
    expect(commandParts(` my-agent  acp --name "two words" --x='a b' `)).toEqual(["my-agent", "acp", "--name", "two words", "--x=a b"]);
    expect(commandParts(`"C:\\Program Files\\agent.exe" acp`)).toEqual(["C:\\Program Files\\agent.exe", "acp"]);
    expect(commandParts("   ")).toEqual([]);
  });
});
