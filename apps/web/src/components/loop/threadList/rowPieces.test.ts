import { expect, it } from "vitest";

import { distinctAgents } from "./AgentLogos";
import { rowMarkOf } from "./RowMark";
import { wordsLeft } from "./ThreadStatusLine";

it("a row says the most pressing thing about its thread", () => {
  const finished = { failure: null, reply: "" };
  const calm = { asking: false, working: false, unseen: null, hasDraft: false, runningShells: 0 };
  expect(rowMarkOf({ asking: true, working: true, unseen: { failure: "no", reply: "" }, hasDraft: true, runningShells: 1 })).toBe("asking");
  expect(rowMarkOf({ ...calm, unseen: { failure: "no", reply: "" }, hasDraft: true })).toBe("failed");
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

it("an answer stays on its row until it is read, or the thread is at work again", () => {
  const answered = { failure: null, reply: "Fixed the rail." };
  expect(wordsLeft(answered, "recent")).toBe("Fixed the rail.");
  expect(wordsLeft({ failure: "No credit left", reply: "Let me look." }, "recent")).toBe("No credit left");
  expect(wordsLeft(answered, "working")).toBeNull();
  expect(wordsLeft(answered, "needs-you")).toBeNull();
  expect(wordsLeft({ failure: null, reply: "" }, "recent")).toBeNull();
  expect(wordsLeft(null, "recent")).toBeNull();
});
