/** What the composer picked beside the model, as `session.send` takes it. */

/**
 * The effort the composer picked, as `session.send`'s `thinking`: the
 * agent's own level id, lower-cased; undefined when none was picked.
 */
export function thinkingLevelOf(
  options: readonly { readonly id?: string; readonly value?: unknown }[] | undefined,
): string | undefined {
  // The picker offers each agent's own levels (Claude's `max`, Codex's
  // `ultra`, …), so whatever was picked goes through; oren core matches it
  // against the agent's choices and leaves out one it does not have.
  const effort = options?.find((option) => option.id === "reasoningEffort")?.value;
  if (typeof effort !== "string" || effort.trim() === "") return undefined;
  return effort.toLowerCase();
}

/**
 * The agent this turn should run under, if the composer picked one.
 *
 * loop's `/<agent> <message>` is a ONE-SHOT: that message runs under the
 * agent's prompt and the session's own agent is untouched. There is no `agent`
 * field on the contract's turn command, so it rides the model selection's
 * options — the same slot reasoning effort uses, and like it, a per-turn
 * choice rather than session state.
 */
export function agentOptionOf(
  options: readonly { readonly id?: string; readonly value?: unknown }[] | undefined,
): string | undefined {
  const agent = options?.find((option) => option.id === "agent")?.value;
  if (typeof agent !== "string") return undefined;
  const trimmed = agent.trim();
  // "default" is loop's name for the built-in persona, which is what sending
  // nothing already means — so it is not worth naming on the wire.
  return trimmed === "" || trimmed === "default" ? undefined : trimmed;
}

/** An agent's level name for the picker: "Xhigh" reads as "Extra high". */
export function levelLabel(level: { readonly id: string; readonly name: string }): string {
  return level.id.toLowerCase() === "xhigh" ? "Extra high" : level.name;
}
