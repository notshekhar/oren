/**
 * Usage, as oren core keeps it (`usage.overview`, `usage.steak`,
 * apps/desktop/src/core/handlers/usage.ts): what each agent and model used
 * over a period, and the activity heatmap — loop's `/steak`, so the two apps
 * agree on what a streak is.
 */
import { useCoreRead } from "./agentAccount";

export type UsagePeriod = "24h" | "7d" | "30d" | "90d" | "all";

/** What one agent and model used in one stretch of the period. */
export interface UsageRow {
  /** Which of the overview's `stretches` it falls in. */
  readonly stretch: number;
  readonly agent: string;
  readonly model: string;
  readonly modelName: string;
  readonly turns: number;
  readonly input: number;
  readonly cacheRead: number;
  readonly cacheWrite: number;
  readonly output: number;
  /** Reported and estimated together; null when nothing could be priced. */
  readonly costUsd: number | null;
  /** The part of `costUsd` oren worked out from API prices. */
  readonly estimatedUsd: number;
  /** Tokens with no cost and no known price. */
  readonly unpricedTokens: number;
  /** What reading from the model's cache saved; null when its price isn't known. */
  readonly savedUsd: number | null;
}

export interface UsageAgent {
  readonly id: string;
  readonly name: string;
  /** The agent an account belongs to; its own id otherwise. */
  readonly kind: string;
  readonly icon?: string;
}

export interface UsageOverview {
  readonly period: UsagePeriod;
  /** Local days (`YYYY-MM-DD`), or the hours' starts in epoch ms for the last 24. */
  readonly stretches: readonly (string | number)[];
  readonly agents: readonly UsageAgent[];
  readonly rows: readonly UsageRow[];
  readonly threads: { readonly total: number; readonly byAgent: Readonly<Record<string, number>> };
}

export interface SteakGrid {
  readonly totalTokens: number;
  readonly stats: {
    readonly currentStreak: number;
    readonly longestStreak: number;
    readonly activeDays: number;
    readonly busiestDay: string;
    readonly busiestDayTokens: number;
  };
  readonly weeks: number;
  /** `cells[weekday][week]`, weekday 0 = Sunday: -1 outside the range, 0 no usage, 1..4 quartiles. */
  readonly cells: readonly (readonly number[])[];
  readonly tokens: readonly (readonly number[])[];
  readonly startDay: string;
  readonly monthLabels: readonly string[];
}

/** The period's usage; while another period loads, the last one stays (its own `period` says which). */
export function useUsageOverview(period: UsagePeriod) {
  return useCoreRead<UsageOverview | null>("usage.overview", { period }, null);
}

export function useSteak() {
  return useCoreRead<SteakGrid | null>("usage.steak", {}, null);
}
