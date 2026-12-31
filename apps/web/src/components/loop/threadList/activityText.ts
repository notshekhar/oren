/** What an agent is doing right now, in a few words: "Editing Icons.tsx", "Running git status". */
import { baseName } from "../../../lib/filePaths";
import type { LiveTurn } from "../../../loop/handlers/liveTurn";
import { toolDisplayName } from "../loopToolSummary";
import { kindIdOf, type VerbGroupKindId } from "../loopVerbGroup";

type Input = Readonly<Record<string, unknown>>;

/** The first of `keys` the call was given as text, on one line. */
function textOf(input: Input, ...keys: string[]): string {
  for (const key of keys) {
    const value = input[key];
    if (typeof value === "string" && value.trim()) return value.trim().replace(/\s+/g, " ");
  }
  return "";
}

const fileName = (input: Input) => baseName(textOf(input, "path", "file_path", "filePath").replace(/[\\/]+$/, ""));

/** The agent's own words for the command when it gave some, else the command without the folder it starts in. */
function commandOf(input: Input): string {
  const said = textOf(input, "description");
  return said ? `: ${said}` : ` ${textOf(input, "command").replace(/^cd \S+ (?:&&|;) /, "")}`.trimEnd();
}

function hostOf(input: Input): string {
  const url = textOf(input, "url");
  return URL.canParse(url) ? new URL(url).hostname : "";
}

/** `server__do_thing` as "do thing". */
const plainToolName = (toolName: string) => toolName.slice(toolName.lastIndexOf("__") + 1).replace(/^_/, "").replaceAll("_", " ");

const DOING: Partial<Record<VerbGroupKindId, (input: Input, toolName: string) => string>> = {
  file: (input) => `Reading ${fileName(input) || "a file"}`,
  edit: (input, toolName) => `${toolName === "write" ? "Writing" : "Editing"} ${fileName(input) || "a file"}`,
  dir: (input) => `Looking in ${fileName(input) || "the folder"}`,
  search: (input) => `Searching ${textOf(input, "pattern", "query") || "the code"}`,
  web: (input) => `Reading ${hostOf(input) || "a page"}`,
  command: (input) => `Running${commandOf(input) || " a command"}`,
  shell: () => "Checking a command",
  subagent: () => "Starting a subagent",
  subthread: () => "Starting a subthread",
  todo: () => "Updating its list",
  memory: () => "Checking its memory",
  skill: (input) => `Using ${textOf(input, "name", "skill") || "a skill"}`,
  data: () => "Querying a database",
  ask: () => "Asking you",
  plan: () => "Planning",
};

function toolText(toolName: string, input: unknown): string {
  const given = input && typeof input === "object" ? (input as Input) : {};
  const doing = DOING[kindIdOf(toolName)];
  if (doing) return doing(given, toolName);
  const named = toolDisplayName(toolName);
  return named === toolName ? `Using ${plainToolName(toolName)}` : named;
}

/** The last thing the turn did. A tool that just ended still counts: what follows is rarely more than a moment. */
export function activityText(turn: LiveTurn | undefined): string {
  if (!turn) return "Working";
  if (turn.compactions.some(({ running }) => running)) return "Making room in its memory";
  const tool = turn.tools.at(-1);
  const thinkingAt = turn.thinking.at(-1)?.seq ?? -1;
  const writingAt = turn.texts.at(-1)?.seq ?? -1;
  if (tool && tool.seq > Math.max(thinkingAt, writingAt)) return toolText(tool.name, tool.input);
  if (thinkingAt === writingAt) return "Working";
  return thinkingAt > writingAt ? "Thinking" : "Writing";
}
