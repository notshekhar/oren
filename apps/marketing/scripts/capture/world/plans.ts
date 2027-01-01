/** How much is left of each plan, for the agents that tell. */
interface Meter {
  readonly meterId: string;
  readonly label: string;
  readonly usedPercent: number;
  /** How long it takes to refill, and when that is. */
  readonly window: string;
  readonly resetsAt: string;
}

const HOUR_MS = 3_600_000;
const inHours = (hours: number): string => new Date(Date.now() + hours * HOUR_MS).toISOString();

const PLANS: Readonly<Record<string, () => readonly Meter[]>> = {
  "claude-code": () => [
    { meterId: "session", label: "Session", usedPercent: 74, window: "PT5H", resetsAt: inHours(2.25) },
    { meterId: "week", label: "This week", usedPercent: 41, window: "P7D", resetsAt: inHours(98) },
  ],
  "codex-cli": () => [
    { meterId: "session", label: "Session", usedPercent: 22, window: "PT5H", resetsAt: inHours(3.1) },
    { meterId: "week", label: "This week", usedPercent: 35, window: "P7D", resetsAt: inHours(110) },
  ],
};

export function quotaOf(agent: string): object[] {
  const meters = PLANS[agent]?.();
  return meters ? [{ poolId: "plan", label: "Plan", state: "available", meters }] : [];
}
