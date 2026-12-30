import { expect, test } from "bun:test";
import type { TranscriptMessage, TranscriptPart } from "@oren/transcript";

import { closingWords } from "./closingWords.js";

const said = (...parts: { type: string; text?: string }[]): TranscriptMessage => ({
  id: "m",
  role: "assistant",
  parts: parts as unknown as TranscriptPart[],
  metadata: { createdAt: 0 },
});

test("is what the agent said last, not what it said on the way", () => {
  expect(closingWords(said({ type: "text", text: "Let me look." }, { type: "tool-read" }, { type: "text", text: "\nFixed it." }))).toBe("Fixed it.");
});

test("is nothing without an answer", () => {
  expect(closingWords(undefined)).toBe("");
  expect(closingWords(said({ type: "tool-read" }))).toBe("");
  expect(closingWords({ ...said({ type: "text", text: "Fix it" }), role: "user" })).toBe("");
});
