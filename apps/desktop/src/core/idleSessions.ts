/**
 * Closes the agent sessions of threads nobody has used for a while.
 *
 * An adapter runs a program for each session it has open, and stops only when
 * all of its threads are idle (agentPool.ts): one busy thread kept every other
 * one's alive. MEASURED 2026-12-31 with Claude: 30 to 160 MB each, still there
 * after seven hours. Closing one ends its program, and the thread's next turn
 * resumes the session, in 0.26 s.
 */
import type { SessionChannel } from "./channel.js";

export interface IdleSessionsOptions {
  /** How long a thread may go unused. */
  readonly idleMs: number;
  /** Whether the thread's session is needed: something runs in it, or somebody was just in the thread. */
  readonly inUse: (channel: SessionChannel) => boolean;
}

export class IdleSessions {
  readonly #options: IdleSessionsOptions;
  readonly #timers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(options: IdleSessionsOptions) {
    this.#options = options;
  }

  /** A turn has ended: from here on the thread may be left alone. */
  watch(channel: SessionChannel): void {
    // A subagent's session is its parent's to end.
    if (channel.parentDriven) return;
    clearTimeout(this.#timers.get(channel.sessionId));
    const timer = setTimeout(() => this.#close(channel), this.#options.idleMs);
    // Tidying memory must never keep oren running.
    timer.unref?.();
    this.#timers.set(channel.sessionId, timer);
  }

  #close(channel: SessionChannel): void {
    this.#timers.delete(channel.sessionId);
    if (this.#options.inUse(channel)) return this.watch(channel);
    const { pooled, acpSessionId } = channel;
    if (!pooled || !acpSessionId || !pooled.agent.closeSession) return;
    // No longer among the opened, so the next turn resumes it; and that waits for this to be over.
    pooled.opened.delete(acpSessionId);
    const close = () => pooled.agent.closeSession!(acpSessionId).catch(() => undefined);
    channel.opening = channel.opening.then(close, close);
  }
}
