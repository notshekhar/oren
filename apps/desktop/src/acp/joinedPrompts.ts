/**
 * Prompts for an agent that takes a second `session/prompt` into the one
 * already running (Antigravity), rather than through ACP steering.
 *
 * Measured against Antigravity 1.6.4 on 2026-12-28: a prompt sent mid-turn is
 * answered in the same reply, and both requests settle together, each with its
 * own share of the tokens. One sent while a stopped prompt is still winding
 * down is refused ("the running prompt is being cancelled"), so a stop has to
 * be waited out first.
 */
import type { PromptResponse } from "@agentclientprotocol/sdk";
import type { Usage } from "@agentclientprotocol/sdk/unstable";

import type { SteerOutcome } from "./connection.js";

/** The tokens a prompt used, which ACP still counts as unstable. */
type WithUsage = PromptResponse & { readonly usage?: Usage | null };

type SendPrompt = () => Promise<PromptResponse>;

interface RunningPrompt {
  /** The prompts that joined it and have not been collected yet. */
  joined: Promise<PromptResponse | undefined>[];
  stopping: boolean;
  readonly settled: Promise<void>;
}

export class JoinedPrompts {
  readonly #running = new Map<string, RunningPrompt>();

  /** Sends a prompt; it resolves once every prompt that joined it has settled too, with their usage added up. */
  async prompt(sessionId: string, send: SendPrompt): Promise<PromptResponse> {
    const settled = Promise.withResolvers<void>();
    const running: RunningPrompt = { joined: [], stopping: false, settled: settled.promise };
    this.#running.set(sessionId, running);
    try {
      let response = await send();
      // One can still join while an earlier one is waited for.
      while (running.joined.length > 0) {
        for (const answer of await Promise.all(running.joined.splice(0))) if (answer) response = withJoined(response, answer);
      }
      return response;
    } finally {
      if (this.#running.get(sessionId) === running) this.#running.delete(sessionId);
      settled.resolve();
    }
  }

  /** Adds a prompt to the running one; rejects when the agent refuses it. */
  async join(sessionId: string, send: SendPrompt): Promise<SteerOutcome> {
    const running = this.#running.get(sessionId);
    if (!running || running.stopping) return "promptRequired";
    const answer = send();
    running.joined.push(answer.catch(() => undefined));
    await answer;
    return "injected";
  }

  stop(sessionId: string): void {
    const running = this.#running.get(sessionId);
    if (running) running.stopping = true;
  }

  /** Waits for a stopped prompt to be over; false when it still isn't after `timeoutMs`. */
  async whenStopped(sessionId: string, timeoutMs: number): Promise<boolean> {
    const running = this.#running.get(sessionId);
    if (!running?.stopping) return true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), timeoutMs);
    });
    try {
      return await Promise.race([running.settled.then(() => true), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}

function withJoined(response: WithUsage, joined: WithUsage): WithUsage {
  const usage = addUsage(response.usage, joined.usage);
  return { ...response, stopReason: joined.stopReason, ...(usage ? { usage } : {}) };
}

function addUsage(left: Usage | null | undefined, right: Usage | null | undefined): Usage | undefined {
  if (!left || !right) return left ?? right ?? undefined;
  const sum = (key: "cachedReadTokens" | "cachedWriteTokens" | "thoughtTokens") => (left[key] ?? 0) + (right[key] ?? 0);
  return {
    ...left,
    inputTokens: left.inputTokens + right.inputTokens,
    outputTokens: left.outputTokens + right.outputTokens,
    totalTokens: left.totalTokens + right.totalTokens,
    cachedReadTokens: sum("cachedReadTokens"),
    cachedWriteTokens: sum("cachedWriteTokens"),
    thoughtTokens: sum("thoughtTokens"),
  };
}
