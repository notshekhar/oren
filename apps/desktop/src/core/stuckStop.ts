/**
 * The adapter for a thread's next turn, once its last one is really over.
 *
 * oren ends a stopped turn after a short grace period, but an agent that takes
 * follow-up prompts into the running one (Antigravity) refuses the next message
 * until its own side has stopped. That normally takes well under a second; when
 * it doesn't, a fresh adapter re-opens the session, as t3code does.
 */
import type { AgentPool, PooledAgent } from "./agentPool.js";
import type { SessionChannel } from "./channel.js";

/** Longer than any stop measured (0.1 s), short enough that a stuck one doesn't look like a hang. */
export const STUCK_STOP_MS = 8_000;

const STILL_STOPPING = "The agent is still stopping the last reply. Send the message again in a moment.";

export interface StoppedAdapter {
  readonly pool: AgentPool;
  readonly channel: SessionChannel;
  readonly agentId: string;
  /** Whether another thread would lose a turn or a shell if the adapter were restarted. */
  readonly usedElsewhere: () => boolean;
  readonly waitMs?: number | undefined;
}

export async function adapterAfterStop({ pool, channel, agentId, usedElsewhere, waitMs }: StoppedAdapter): Promise<PooledAgent> {
  const pooled = await pool.get(agentId);
  if (channel.pooled !== pooled || !channel.acpSessionId || !pooled.agent.whenStopped) return pooled;
  if (await pooled.agent.whenStopped(channel.acpSessionId, waitMs ?? STUCK_STOP_MS)) return pooled;
  if (usedElsewhere()) throw new Error(STILL_STOPPING);
  await pool.retire(agentId);
  return pool.get(agentId);
}
