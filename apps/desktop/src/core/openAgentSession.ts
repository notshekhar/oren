/** How a thread's agent session opens: resumed when there is one, and told about oren's tools when it has them. */
import type { McpServer } from "@agentclientprotocol/sdk";

import type { Agent, OpenedSession, SessionOpen } from "../acp/connection.js";
import { OREN_SERVER_NAME } from "../mcp/host.js";
import { OREN_INSTRUCTIONS } from "../mcp/instructions.js";

/** oren's instructions go with oren's server: a thread that opens without it hears nothing about its tools. */
export function instructionsFor(servers: readonly McpServer[]): string | undefined {
  return servers.some((server) => server.name === OREN_SERVER_NAME) ? OREN_INSTRUCTIONS : undefined;
}

/**
 * Re-opens the agent's previous session when there is one, else (or when
 * that fails) opens a new one — and says which, since a new session needs
 * the whole thread told to it.
 */
export async function openAgentSession(
  agent: Agent,
  cwd: string,
  previous: string | null,
  open: SessionOpen,
): Promise<OpenedSession & { readonly resumed: boolean }> {
  if (previous !== null) {
    const reopened = await agent.reopenSession(previous, cwd, open).catch(() => null);
    if (reopened) return { ...reopened, resumed: true };
  }
  return { ...(await agent.newSession(cwd, open)), resumed: false };
}
