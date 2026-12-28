/**
 * What each turn cost, per agent and model.
 *
 * Agents report usage in different ways — some with a dollar cost, some with
 * token counts only — so a turn records whatever it was told and `cost_usd`
 * stays null when the agent gave no price, rather than oren inventing one.
 *
 * Every total but a single thread's and the last 24 hours' reads
 * `usage_daily` — one row per local day, agent and model, kept by a trigger as
 * turns are written (migrations 5 and 16) — so Usage costs about the same with
 * a thousand turns or a million.
 */
import type { DatabaseSync } from "node:sqlite";

/** An hour of the last-24-hours chart. */
export const HOUR_MS = 60 * 60 * 1000;

/** A local day as `YYYY-MM-DD` — the same day SQLite's 'localtime' gives. */
export function localDay(date: Date): string {
  return date.toLocaleDateString("sv");
}

export interface TurnUsage {
  readonly sessionId: string;
  readonly agent: string;
  readonly model: string | null;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedTokens: number;
  /** Tokens written to the model's cache; none when the agent doesn't say. */
  readonly cacheWriteTokens?: number;
  readonly costUsd: number | null;
}

export interface UsageTotal {
  readonly agent: string;
  readonly model: string | null;
  readonly turns: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedTokens: number;
  /** Sum of the turns that reported a cost; null when none did. */
  readonly costUsd: number | null;
}

/** What one agent and model used in one stretch of time: a day, or an hour of the last 24. */
export interface UsageSlice {
  /** A local day (`YYYY-MM-DD`), or the hour's start in epoch ms. */
  readonly at: string | number;
  readonly agent: string;
  readonly model: string | null;
  readonly turns: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedTokens: number;
  readonly cacheWriteTokens: number;
  /** Sum of the turns that reported a cost; null when none did. */
  readonly costUsd: number | null;
  /** The part of the tokens no agent put a price on. */
  readonly unpricedInputTokens: number;
  readonly unpricedOutputTokens: number;
  readonly unpricedCachedTokens: number;
  readonly unpricedCacheWriteTokens: number;
}

/** How many threads ran, in all and on each agent; one that switched agents counts for both. */
export interface ThreadCounts {
  readonly total: number;
  readonly byAgent: Readonly<Record<string, number>>;
}

export interface SessionUsage {
  readonly turns: number;
  /** How many of the turns reported a price. */
  readonly pricedTurns: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedTokens: number;
  /** Null when no turn reported a price. */
  readonly costUsd: number | null;
}

export class Usage {
  readonly #db: DatabaseSync;
  readonly #now: () => number;

  constructor(db: DatabaseSync, now: () => number = Date.now) {
    this.#db = db;
    this.#now = now;
  }

  record(turn: TurnUsage): void {
    this.#db
      .prepare(
        `INSERT INTO usage (session_id, agent, model, input_tokens, output_tokens, cached_tokens, cache_write_tokens, cost_usd, at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        turn.sessionId,
        turn.agent,
        turn.model,
        turn.inputTokens,
        turn.outputTokens,
        turn.cachedTokens,
        turn.cacheWriteTokens ?? 0,
        turn.costUsd,
        this.#now(),
      );
  }

  /** One thread's spend: every turn's cost and tokens added up. */
  forSession(sessionId: string): SessionUsage {
    const row = this.#db
      .prepare(
        `SELECT COUNT(*) AS turns, COUNT(cost_usd) AS pricedTurns, COALESCE(SUM(input_tokens), 0) AS inputTokens,
                COALESCE(SUM(output_tokens), 0) AS outputTokens, COALESCE(SUM(cached_tokens), 0) AS cachedTokens,
                SUM(cost_usd) AS costUsd
         FROM usage WHERE session_id = ?`,
      )
      .get(sessionId) as unknown as SessionUsage;
    return row;
  }

  /**
   * Totals per agent and model since `since` (ms), biggest spend first. The
   * window starts at the beginning of the local day `since` falls in.
   */
  totals(since = 0): UsageTotal[] {
    return this.#db
      .prepare(
        `SELECT agent, NULLIF(model, '') AS model, SUM(turns) AS turns,
                SUM(input_tokens) AS inputTokens, SUM(output_tokens) AS outputTokens,
                SUM(cached_tokens) AS cachedTokens, SUM(cost_usd) AS costUsd
         FROM usage_daily WHERE day >= ? GROUP BY agent, model ORDER BY costUsd DESC, turns DESC`,
      )
      .all(since > 0 ? localDay(new Date(since)) : "") as unknown as UsageTotal[];
  }

  /** Tokens processed per local day, cached ones included as in the page's totals; days with none are left out. */
  dailyTokens(): Map<string, number> {
    const rows = this.#db
      .prepare(
        `SELECT day, SUM(input_tokens + output_tokens + cached_tokens + cache_write_tokens) AS tokens
         FROM usage_daily GROUP BY day HAVING tokens > 0`,
      )
      .all() as unknown as { day: string; tokens: number }[];
    return new Map(rows.map((row) => [row.day, row.tokens]));
  }

  /** What each agent and model used, day by day, from local day `since` on; "" for every day. */
  daySlices(since: string): UsageSlice[] {
    return this.#db
      .prepare(
        `SELECT day AS at, agent, NULLIF(model, '') AS model, turns, input_tokens AS inputTokens, output_tokens AS outputTokens,
                cached_tokens AS cachedTokens, cache_write_tokens AS cacheWriteTokens, cost_usd AS costUsd,
                unpriced_input_tokens AS unpricedInputTokens, unpriced_output_tokens AS unpricedOutputTokens,
                unpriced_cached_tokens AS unpricedCachedTokens, unpriced_cache_write_tokens AS unpricedCacheWriteTokens
         FROM usage_daily WHERE day >= ? ORDER BY day`,
      )
      .all(since) as unknown as UsageSlice[];
  }

  /** The same by the hour from `since` (ms): a day's turns at most, read through their index by time. */
  hourSlices(since: number): UsageSlice[] {
    // A number this big is bound as a REAL, which would divide without rounding down to the hour.
    const start = "CAST(?1 AS INTEGER)";
    const unpriced = (column: string) => `SUM(iif(cost_usd IS NULL, ${column}, 0))`;
    return this.#db
      .prepare(
        `SELECT ${start} + (at - ${start}) / ${HOUR_MS} * ${HOUR_MS} AS at, agent, model, COUNT(*) AS turns, SUM(input_tokens) AS inputTokens,
                SUM(output_tokens) AS outputTokens, SUM(cached_tokens) AS cachedTokens, SUM(cache_write_tokens) AS cacheWriteTokens,
                SUM(cost_usd) AS costUsd, ${unpriced("input_tokens")} AS unpricedInputTokens,
                ${unpriced("output_tokens")} AS unpricedOutputTokens, ${unpriced("cached_tokens")} AS unpricedCachedTokens,
                ${unpriced("cache_write_tokens")} AS unpricedCacheWriteTokens
         FROM usage WHERE usage.at >= ?1 GROUP BY 1, agent, model ORDER BY 1`,
      )
      .all(since) as unknown as UsageSlice[];
  }

  /** Threads that ran from local day `since` on; "" for every day. */
  threadsSinceDay(since: string): ThreadCounts {
    return this.#threads("usage_daily_threads WHERE day >= ?", since);
  }

  /** Threads that ran from `since` (ms) on. */
  threadsSince(since: number): ThreadCounts {
    return this.#threads("usage WHERE at >= ?", since);
  }

  #threads(source: string, since: string | number): ThreadCounts {
    const { total } = this.#db.prepare(`SELECT COUNT(DISTINCT session_id) AS total FROM ${source}`).get(since) as { total: number };
    const rows = this.#db
      .prepare(`SELECT agent, COUNT(DISTINCT session_id) AS threads FROM ${source} GROUP BY agent`)
      .all(since) as unknown as { agent: string; threads: number }[];
    return { total, byAgent: Object.fromEntries(rows.map((row) => [row.agent, row.threads])) };
  }
}
