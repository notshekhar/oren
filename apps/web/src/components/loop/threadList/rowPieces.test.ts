import { expect, it } from "vitest";

import { distinctAgents } from "./AgentLogos";
import { rowMarkOf } from "./RowMark";

it("a row says the most pressing thing about its thread", () => {
  const finished = { failure: null };
  const calm = { asking: false, working: false, unseen: null, hasDraft: false, runningShells: 0 };
  expect(rowMarkOf({ asking: true, working: true, unseen: { failure: "no" }, hasDraft: true, runningShells: 1 })).toBe("asking");
  expect(rowMarkOf({ ...calm, unseen: { failure: "no" }, hasDraft: true })).toBe("failed");
  expect(rowMarkOf({ ...calm, unseen: finished, hasDraft: true })).toBe("finished");
  // Running again: how the last turn ended is old news.
  expect(rowMarkOf({ ...calm, unseen: finished, working: true })).toBe("time");
  expect(rowMarkOf({ ...calm, hasDraft: true, runningShells: 1 })).toBe("draft");
  expect(rowMarkOf({ ...calm, runningShells: 1 })).toBe("shells");
  expect(rowMarkOf(calm)).toBe("time");
});

it("an agent's accounts wear one mark, the latest first", () => {
  expect(distinctAgents(["claude-code--work", "codex-cli", "claude-code", "loop"])).toEqual(["claude-code--work", "codex-cli", "loop"]);
});
