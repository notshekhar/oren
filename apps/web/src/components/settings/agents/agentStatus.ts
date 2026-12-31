/** Where an agent stands, in the words and colour Settings shows it in. */
import type { AgentRow } from "../../../loop/agents";

export const STATE_DOT: Record<AgentRow["state"], string> = {
  ready: "bg-emerald-500",
  "not-required": "bg-emerald-500",
  "signed-out": "bg-amber-500",
  unknown: "bg-muted-foreground/50",
  error: "bg-destructive",
  off: "bg-muted-foreground/30",
};

function accountLine(agent: AgentRow): string | null {
  const active = agent.accounts.filter((account) => account.active !== false);
  const account = active[0] ?? agent.accounts[0];
  if (!account) return null;
  const who = account.email ?? account.name ?? account.organization ?? account.description;
  return who ? `${account.label} · ${who}` : account.label;
}

export function headline(agent: AgentRow, checking: boolean): string {
  if (agent.busy) return agent.busy;
  switch (agent.state) {
    case "off":
      return "Off: not offered for new threads";
    case "ready":
      return accountLine(agent) ? `Signed in · ${accountLine(agent)}` : "Signed in";
    case "not-required":
      return "Ready, no sign-in needed";
    case "signed-out":
      return "Not signed in";
    case "error":
      return "Couldn't start";
    default:
      // The agent doesn't report sign-in (no `auth/status`): a turn will say.
      return checking ? "Checking…" : agent.authMethods.length > 0 ? "Installed · sign-in not reported" : "Ready";
  }
}
