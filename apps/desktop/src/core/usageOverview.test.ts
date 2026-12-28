/** The Usage page's data: real turns in a real database, priced from a table in LiteLLM's shape. */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { openStore } from "../store/index.js";
import { ModelPrices, parsePrices, rateOf } from "./modelPrices.js";
import { usageOverview } from "./usageOverview.js";

const PRICES = JSON.stringify({
  "gpt-6-luna": { input_cost_per_token: 0.001, output_cost_per_token: 0.005, cache_read_input_token_cost: 0.0001 },
  "claude-opus-5-6": { input_cost_per_token: 0.004, output_cost_per_token: 0.02, cache_read_input_token_cost: 0.0004 },
  "reseller/gemini-helium": { input_cost_per_token: 1, output_cost_per_token: 1 },
  "an-image-model": { output_cost_per_image: 1 },
});
const RATES = parsePrices(PRICES);
const NOW = new Date(2026, 11, 28, 15, 30).getTime();
const HOUR = 60 * 60 * 1000;

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "oren-usage-"));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function usageStore() {
  let now = NOW;
  const store = openStore(join(tempDir(), "oren.db"), () => now);
  cleanups.unshift(() => store.db.close());
  const threads = new Set<string>();
  return {
    store,
    turn: (hoursAgo: number, agent: string, model: string, costUsd: number | null, thread = "a") => {
      now = NOW - hoursAgo * HOUR;
      if (!threads.has(thread)) store.sessions.create({ id: thread, cwd: "/w", provider: agent, model });
      threads.add(thread);
      store.usage.record({ sessionId: thread, agent, model, inputTokens: 100, outputTokens: 10, cachedTokens: 1000, costUsd });
    },
  };
}

describe("usage overview", () => {
  test("a reported cost is kept, a missing one is estimated, and an unknown model stays unpriced", () => {
    const { store, turn } = usageStore();
    turn(1, "codex-cli", "gpt-6-luna", null);
    turn(1, "codex-cli", "gpt-6-luna", 2);
    turn(1, "antigravity-acp", "gemini-helium", null);
    const rows = usageOverview(store, RATES, "7d", NOW).rows;
    const luna = rows.find((row) => row.model === "gpt-6-luna")!;
    // 100 in, 10 out and 1000 cached, once: the priced turn is not estimated again.
    expect(luna.estimatedUsd).toBeCloseTo(0.25, 9);
    expect(luna.costUsd).toBeCloseTo(2.25, 9);
    expect(luna.savedUsd).toBeCloseTo(2000 * 0.0009, 9);
    expect(rows.find((row) => row.model === "gemini-helium")).toMatchObject({ costUsd: null, unpricedTokens: 1110, savedUsd: null });
  });

  test("every stretch of the period is there, and each turn lands in its own", () => {
    const { store, turn } = usageStore();
    turn(0, "codex-cli", "gpt-6-luna", 1);
    turn(23, "codex-cli", "gpt-6-luna", 1, "b");
    turn(24, "codex-cli", "gpt-6-luna", 1, "c");
    turn(24 * 10, "claude-code", "opus", 1, "d");
    const day = usageOverview(store, RATES, "24h", NOW);
    expect(day.stretches).toHaveLength(24);
    expect(day.rows.map((row) => row.stretch)).toEqual([0, 23]);
    expect(day.threads.total).toBe(2);
    const week = usageOverview(store, RATES, "7d", NOW);
    expect([week.stretches.length, week.stretches[0], week.stretches.at(-1)]).toEqual([7, "2026-12-22", "2026-12-28"]);
    expect(week.agents.map((agent) => agent.id)).toEqual(["codex-cli"]);
    const all = usageOverview(store, RATES, "all", NOW);
    expect([all.stretches.length, all.stretches[0], all.threads.total]).toEqual([11, "2026-12-18", 4]);
  });

  test("an oren nothing has run in yet has an empty day, not a crash", () => {
    const { store } = usageStore();
    expect(usageOverview(store, {}, "all", NOW)).toMatchObject({ stretches: ["2026-12-28"], rows: [], threads: { total: 0 } });
  });
});

describe("model prices", () => {
  test("only makers' own prices count, and Claude's families go by the name beside them", () => {
    expect(Object.keys(RATES)).toEqual(["gpt-6-luna", "claude-opus-5-6"]);
    expect(rateOf(RATES, "opus", "Opus 5.6")?.input).toBe(0.004);
    expect(rateOf(RATES, "openai/gpt-6-luna", "6 Luna")?.input).toBe(0.001);
    expect(rateOf(RATES, "gemini-helium", "Gemini Helium")).toBeUndefined();
    expect(rateOf(RATES, "constructor", "x")).toBeUndefined();
  });

  test("the table is fetched once, kept on disk, and missing while offline", async () => {
    const path = join(tempDir(), "prices.json");
    let fetches = 0;
    const online = (async () => (fetches++, new Response(PRICES))) as unknown as typeof fetch;
    const offline = (async () => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
    expect(await new ModelPrices(path, offline).table()).toEqual({});
    const prices = new ModelPrices(path, online);
    expect(await prices.table()).toEqual(RATES);
    await prices.table();
    expect(fetches).toBe(1);
    expect(await new ModelPrices(path, offline).table()).toEqual(RATES);
  });
});
