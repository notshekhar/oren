import { expect, it } from "vitest";

import { recentOf, type RecentRow } from "./rest";

const row = (id: string, lastPromptAt: number, more: Partial<RecentRow> = {}): RecentRow => ({ id, lastPromptAt, name: id, provider: "claude-code", running: false, ...more });

it("offers the person's own threads that rest, the latest first, though a pinned one comes with the page", () => {
  const rows = [
    row("running", 9, { running: true }),
    row("aside", 8, { btw: { parentId: "x" } }),
    row("helper", 7, { threadKind: "subagent" }),
    row("pinned", 1),
    row("branch", 5, { threadKind: "branch" }),
    { ...row("unnamed", 6, { firstUserMessage: "Fix it", lastProvider: "codex-cli" }), name: undefined },
    row("third", 4),
  ] as RecentRow[];
  expect(recentOf(rows).map(({ id, title, agentId }) => [id, title, agentId])).toEqual([
    ["unnamed", "Fix it", "codex-cli"],
    ["branch", "branch", "claude-code"],
    ["third", "third", "claude-code"],
  ]);
});
