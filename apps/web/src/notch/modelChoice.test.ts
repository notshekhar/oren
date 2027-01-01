import { expect, it } from "vitest";

import { levelOf, type Model, modelsFrom, search, withLevel, withModel } from "./modelChoice";

const thinkingLevels = [{ id: "low", name: "Low" }, { id: "xhigh", name: "Xhigh" }];
const [opus, sol, plain] = modelsFrom([
  { id: "claude-code/opus", provider: "claude-code", name: "Claude Code · Opus 5.6", thinkingLevels, currentThinking: "low" },
  { id: "codex-cli/sol", provider: "codex-cli", name: "Codex · 6.1 Sol · fast", thinkingLevels: [{ id: "low", name: "Low" }] },
  { id: "tide/default", provider: "tide", name: "Default" },
]) as [Model, Model, Model];
const last = { model: "claude-code/opus", options: [{ id: "agent", value: "mode:plan" }, { id: "reasoningEffort", value: "xhigh" }] };

it("names a model without its agent, whose mark is beside it", () => {
  expect([opus, sol, plain].map(({ name }) => name)).toEqual(["Opus 5.6", "6.1 Sol · fast", "Default"]);
});

it("another model keeps what was picked before, but no thinking level it doesn't have", () => {
  expect(withModel(last, opus)).toEqual(last);
  expect(withModel(last, sol)).toEqual({ model: "codex-cli/sol", options: [{ id: "agent", value: "mode:plan" }] });
});

it("shows the picked level, or else the one the agent is on", () => {
  expect(levelOf(last, opus)?.name).toBe("Extra high");
  expect(levelOf({ model: "claude-code/opus", options: [] }, opus)?.name).toBe("Low");
  expect(levelOf(withLevel(last, "low"), opus)?.name).toBe("Low");
  expect(levelOf(last, plain)).toBeUndefined();
});

it("finds a model by its agent's name and its own", () => {
  const names: Record<string, string> = { "claude-code": "Claude Code", "codex-cli": "Codex", tide: "Tide" };
  const found = (query: string) => search([opus, sol, plain], query, (id) => names[id]!).map(({ id }) => id);
  expect(found("codex sol")).toEqual(["codex-cli/sol"]);
  expect(found("OPUS")).toEqual(["claude-code/opus"]);
  expect(found("codex opus")).toEqual([]);
});
