/** The threads of a person who makes a teapot with an API. All of it is made up. */
import { oneForEachAgent } from "./agents";
import { boil, coffee } from "./kitchen";
import { ship } from "./ship";
import { days, type Thread } from "./steps";

/** Rows that are only read, never opened. */
const quiet: readonly Thread[] = [
  { id: "lid", title: "Design the lid", agent: "claude-code", model: "opus", minutesAgo: 200 },
  { id: "api", title: "Kettle API", agent: "codex-cli", before: ["claude-code"], model: "gpt-6.1-sol", minutesAgo: days(1) + 200 },
  { id: "spout", title: "Stop the spout from dripping", agent: "claude-code", model: "opus", minutesAgo: days(2) },
  { id: "descale", title: "Descale the test suite", agent: "opencode", model: "opencode/big-pickle", minutesAgo: days(4) },
  { id: "saucer", title: "Saucer support", agent: "antigravity-acp", model: "gemini-helium", minutesAgo: days(9) },
];

export const TEAPOT_THREADS: readonly Thread[] = [ship, boil, coffee, ...oneForEachAgent, ...quiet];
