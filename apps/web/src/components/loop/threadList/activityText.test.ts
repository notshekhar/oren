import { expect, it } from "vitest";

import { activityText } from "./activityText";
import type { LiveTurn } from "../../../loop/handlers/liveTurn";

const turn = (over: Partial<Record<"tools" | "texts" | "thinking" | "compactions", unknown[]>>) =>
  ({ tools: [], texts: [], thinking: [], compactions: [], ...over }) as unknown as LiveTurn;
const doing = (name: string, input: unknown = {}) => activityText(turn({ tools: [{ name, input, seq: 1 }] }));

it("says what a tool call does in plain words, with only the end of a path", () => {
  expect(doing("edit", { path: "/work/oren/src/Icons.tsx" })).toBe("Editing Icons.tsx");
  expect(doing("write", { path: "/work/notes/" })).toBe("Writing notes");
  expect(doing("read")).toBe("Reading a file");
  expect(doing("bash", { command: "cd /work/oren && git status\n--short" })).toBe("Running git status --short");
  expect(doing("bash", { command: "ls", description: "List the files" })).toBe("Running: List the files");
  expect(doing("bash", undefined)).toBe("Running a command");
  expect(doing("webfetch", { url: "https://example.com/a?b" })).toBe("Reading example.com");
  expect(doing("webfetch", { url: "not a url" })).toBe("Reading a page");
  expect(doing("docs__search_pages")).toBe("Using search pages");
  expect(doing("oren__sql")).toBe("Queried a database");
});

it("follows the last thing in the turn", () => {
  const tool = { name: "grep", input: { pattern: "foo" }, seq: 3 };
  expect(activityText(undefined)).toBe("Working");
  expect(activityText(turn({}))).toBe("Working");
  expect(activityText(turn({ thinking: [{ seq: 1 }], texts: [{ seq: 2 }] }))).toBe("Writing");
  expect(activityText(turn({ thinking: [{ seq: 1 }], texts: [{ seq: 2 }], tools: [tool] }))).toBe("Searching foo");
  expect(activityText(turn({ thinking: [{ seq: 4 }], tools: [tool] }))).toBe("Thinking");
  expect(activityText(turn({ tools: [tool], compactions: [{ running: true }] }))).toBe("Making room in its memory");
});
