import { describe, expect, it } from "vitest";

import type { UsageOverview, UsageRow } from "../../loop/usage";
import { byStretch, rankAgents, rankModels, sumRows } from "./usageModel";

const row = (over: Partial<UsageRow>): UsageRow => ({
  stretch: 0,
  agent: "claude-code",
  model: "opus",
  modelName: "Opus 5.6",
  turns: 1,
  input: 10,
  cacheRead: 100,
  cacheWrite: 5,
  output: 1,
  costUsd: 3,
  estimatedUsd: 0,
  unpricedTokens: 0,
  savedUsd: 2,
  ...over,
});
const gemini = { agent: "gemini", model: "helium", modelName: "Helium", costUsd: null, savedUsd: null, unpricedTokens: 1116, cacheRead: 1100 };
const rows = [row({}), row({ stretch: 2, costUsd: 1 }), row({ stretch: 2, ...gemini })];
const overview: UsageOverview = {
  period: "7d",
  stretches: ["2026-12-26", "2026-12-27", "2026-12-28"],
  agents: ["claude-code", "codex", "gemini"].map((id) => ({ id, name: id, kind: id })),
  rows,
  threads: { total: 2, byAgent: {} },
};

describe("usage sums", () => {
  it("an unpriced agent adds tokens, and leaves what is known of the cost alone", () => {
    expect(sumRows(rows)).toMatchObject({ tokens: 1348, costUsd: 4, savedUsd: 4, unpricedTokens: 1116 });
    expect(sumRows([rows[2]!]).costUsd).toBeNull();
    expect(sumRows([]).costUsd).toBeNull();
  });

  it("agents and models rank by what is shown, without the ones that didn't run", () => {
    expect(rankAgents(overview, rows, "cost").map(({ item, share }) => [item.id, share])).toEqual([
      ["claude-code", 1],
      ["gemini", 0],
    ]);
    expect(rankAgents(overview, rows, "tokens").map(({ item }) => item.id)).toEqual(["gemini", "claude-code"]);
    expect(rankModels(rows, "cost")[0]).toMatchObject({ item: { name: "Opus 5.6" }, figures: { costUsd: 4 } });
  });

  it("a quiet day is still a day", () => {
    const days = byStretch(overview, rows);
    expect(days.map((day) => day.total.tokens)).toEqual([116, 0, 1232]);
    expect(days[2]!.byAgent.get("claude-code")?.costUsd).toBe(1);
  });
});
