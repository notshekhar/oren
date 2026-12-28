/**
 * The colour each agent keeps everywhere on the Usage page. t3code's, so the
 * two apps read alike; Claude's is its brand's, the others' tell apart in both
 * themes.
 */
import type { UsageAgent } from "../../loop/usage";

const COLORS: Readonly<Record<string, string>> = {
  "codex-cli": "var(--foreground)",
  "claude-code": "#d97757",
  "grok-build": "color-mix(in oklab, var(--foreground) 72%, var(--background))",
  opencode: "#5b9bbd",
  "antigravity-acp": "#8c7bd1",
  gemini: "#8c7bd1",
  "pi-acp": "#4d9f8a",
  "github-copilot-cli": "#be62bb",
};
/** For agents with no colour of their own, handed out in order. */
const OTHERS = ["#c49a3a", "#5f8f4e", "#b85c7a", "#4f86c6"];
/** Each further account of an agent is this much paler than the one before. */
const ACCOUNT_FADE_PERCENT = 30;

export function agentColors(agents: readonly Pick<UsageAgent, "id" | "kind">[]): ReadonlyMap<string, string> {
  const colors = new Map<string, string>();
  const seen = new Map<string, number>();
  const unknown = [...new Set(agents.map((agent) => agent.kind))].filter((kind) => !COLORS[kind]);
  for (const { id, kind } of agents) {
    const base = COLORS[kind] ?? OTHERS[unknown.indexOf(kind) % OTHERS.length]!;
    const nth = seen.get(kind) ?? 0;
    seen.set(kind, nth + 1);
    const strength = Math.max(ACCOUNT_FADE_PERCENT, 100 - nth * ACCOUNT_FADE_PERCENT);
    colors.set(id, nth === 0 ? base : `color-mix(in oklab, ${base} ${strength}%, var(--background))`);
  }
  return colors;
}
