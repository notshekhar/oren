/**
 * Plan limits read outside an agent's adapter, for one whose adapter reports
 * none (Antigravity, agents/antigravityQuota.ts). A read can take ten seconds,
 * so only the first is waited for: later ones answer from the last reading and
 * refresh it behind, and the adapter is never started for it.
 */
import type { QuotaPool } from "@agentclientprotocol/sdk/unstable";

import type { AgentPool, QuotaSnapshot } from "./agentPool.js";

/** Reads an agent's plan limits, or undefined for an agent whose adapter reports them itself. */
export type ReadQuota = (agentId: string) => Promise<readonly QuotaPool[]> | undefined;

/** The composer's meter asks every two minutes; opening it asks again at once. */
const FRESH_MS = 60_000;

export class QuotaReader {
  readonly #read: ReadQuota;
  readonly #pool: Pick<AgentPool, "lastQuota" | "noteQuota">;
  readonly #reading = new Map<string, Promise<QuotaSnapshot | undefined>>();

  constructor(read: ReadQuota, pool: Pick<AgentPool, "lastQuota" | "noteQuota">) {
    this.#read = read;
    this.#pool = pool;
  }

  /** The agent's limits, or undefined for an agent to ask through its adapter. */
  status(agentId: string): Promise<QuotaSnapshot | undefined> | undefined {
    const running = this.#reading.get(agentId);
    const known = this.#pool.lastQuota(agentId);
    if (running) return known ? Promise.resolve(known) : running;
    if (known && Date.now() - known.checkedAt < FRESH_MS) return Promise.resolve(known);
    const read = this.#read(agentId);
    if (!read) return undefined;
    const reading = this.#keep(agentId, read);
    return known ? Promise.resolve(known) : reading;
  }

  /** Keeps what a read brings; one that fails leaves the last good answer. */
  #keep(agentId: string, read: Promise<readonly QuotaPool[]>): Promise<QuotaSnapshot | undefined> {
    const reading = read
      .then((pools) => this.#pool.noteQuota(agentId, pools))
      .catch(() => undefined)
      .then(() => this.#pool.lastQuota(agentId))
      .finally(() => this.#reading.delete(agentId));
    this.#reading.set(agentId, reading);
    return reading;
  }
}
