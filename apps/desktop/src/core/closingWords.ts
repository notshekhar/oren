/** The start of what an agent said last in a turn: enough for a list to say how the turn went, without reading the thread. */
import type { TranscriptMessage } from "@oren/transcript";

/** Sent with every turn that ends, so never a whole report. */
const CLOSING_WORDS_MAX = 600;

/** Empty when the turn ended without a word. What it said between its tool calls is not the answer, so only the last text counts. */
export function closingWords(message: TranscriptMessage | undefined): string {
  if (message?.role !== "assistant") return "";
  const last = message.parts.findLast((part) => part.type === "text");
  return last?.type === "text" ? last.text.trim().slice(0, CLOSING_WORDS_MAX) : "";
}
