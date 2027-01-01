/** What an agent is doing right now, from the event it just sent, in the few words a list has room for. */
import { basename } from "node:path";

/** Long enough for a command, short enough for one line. */
const MAX_LENGTH = 60;

interface EventPart {
  readonly type?: string;
  readonly data?: unknown;
}

type Input = Readonly<Record<string, unknown>>;

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const fileOf = (input: Input): string => basename(text(input["path"]).replaceAll("\\", "/"));
const firstLine = (value: string): string => value.split("\n", 1)[0] ?? "";

/** The tools every agent's own are mapped to (acp/toolMap.ts). */
const TOOLS: Readonly<Record<string, (input: Input) => string>> = {
  bash: (input) => `Running ${firstLine(text(input["command"])) || "a command"}`,
  read: (input) => `Reading ${fileOf(input) || "a file"}`,
  edit: (input) => `Editing ${fileOf(input) || "a file"}`,
  write: (input) => `Writing ${fileOf(input) || "a file"}`,
  grep: (input) => `Searching for ${text(input["pattern"]) || "something"}`,
  find: (input) => `Looking for ${text(input["pattern"]) || "files"}`,
  ls: (input) => `Looking in ${fileOf(input) || "a folder"}`,
  webfetch: (input) => `Reading ${text(input["url"]).replace(/^https?:\/\//, "") || "a page"}`,
  websearch: (input) => `Searching the web for ${text(input["query"]) || "something"}`,
  task: (input) => `Helper: ${text(input["description"]) || "working"}`,
  plan: () => "Writing a plan",
};

/** `server__some_tool` and `SomeTool` as words. */
const wordsOf = (toolName: string): string => `Using ${(toolName.split("__").at(-1) ?? toolName).replaceAll("_", " ")}`;

const shortened = (words: string): string => (words.length > MAX_LENGTH ? `${words.slice(0, MAX_LENGTH - 1).trimEnd()}…` : words);

/** Null for an event that says nothing new about it. */
export function doingNow({ type, data }: EventPart): string | null {
  if (type === "text-delta") return "Writing";
  if (type === "reasoning-start") return "Thinking";
  if (type !== "tool-call" && type !== "tool-input-start") return null;
  const { toolName, input } = (data ?? {}) as { toolName?: unknown; input?: unknown };
  const name = text(toolName);
  if (!name) return null;
  const describe = TOOLS[name];
  return shortened(describe ? describe((input ?? {}) as Input) : wordsOf(name));
}
