/**
 * What the Usage page draws for one period: every agent and model, stretch by
 * stretch (hours for the last 24, days otherwise), with a cost. A turn's cost
 * is the agent's own where it gave one, else the API price of its tokens.
 */
import type { SessionConfigOption } from "@agentclientprotocol/sdk";

import { listAgents } from "../agents/registry.js";
import type { Store } from "../store/index.js";
import { HOUR_MS, localDay, type ThreadCounts, type UsageSlice } from "../store/usage.js";
import { knownOptions } from "./knownOptions.js";
import { type ModelRate, rateOf, type RateTable } from "./modelPrices.js";

export const USAGE_PERIODS = ["24h", "7d", "30d", "90d", "all"] as const;
export type UsagePeriod = (typeof USAGE_PERIODS)[number];

const HOURS_SHOWN = 24;
const PERIOD_DAYS = { "7d": 7, "30d": 30, "90d": 90 } as const;

export interface UsageRow {
  /** Which of `stretches` it falls in. */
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
  /** The part of `costUsd` that oren worked out from API prices. */
  readonly estimatedUsd: number;
  /** Tokens with no cost and no known price. */
  readonly unpricedTokens: number;
  /** What reading from the cache saved over sending the tokens again; null when the price isn't known. */
  readonly savedUsd: number | null;
}

export interface UsageOverview {
  readonly period: UsagePeriod;
  /** Each stretch's local day (`YYYY-MM-DD`), or an hour's start in epoch ms; ones nothing ran in included. */
  readonly stretches: readonly (string | number)[];
  readonly agents: readonly { readonly id: string; readonly name: string; readonly kind: string; readonly icon?: string }[];
  readonly rows: readonly UsageRow[];
  readonly threads: ThreadCounts;
}

export function usagePeriod(value: unknown): UsagePeriod {
  return USAGE_PERIODS.find((period) => period === value) ?? "30d";
}

interface Span {
  readonly stretches: readonly (string | number)[];
  readonly slices: readonly UsageSlice[];
  readonly threads: ThreadCounts;
}

export function usageOverview(store: Store, prices: RateTable, period: UsagePeriod, now = Date.now()): UsageOverview {
  const { stretches, slices, threads } = period === "24h" ? lastHours(store, now) : days(store, period, now);
  const positions = new Map(stretches.map((stretch, index) => [stretch, index]));
  const nameOf = modelNames(store);
  const used = new Set(slices.map((slice) => slice.agent));
  const listed = listAgents(store.settings).filter((spec) => used.has(spec.id));
  const gone = [...used].filter((id) => !listed.some((spec) => spec.id === id));
  return {
    period,
    stretches,
    agents: [
      ...listed.map((spec) => ({ id: spec.id, name: spec.name, kind: spec.baseId ?? spec.id, ...(spec.icon ? { icon: spec.icon } : {}) })),
      ...gone.map((id) => ({ id, name: id, kind: id })),
    ],
    rows: slices.map((slice) => usageRow(slice, positions.get(slice.at)!, nameOf(slice.agent, slice.model), prices)),
    threads,
  };
}

function lastHours(store: Store, now: number): Span {
  const thisHour = new Date(now).setMinutes(0, 0, 0);
  const since = thisHour - (HOURS_SHOWN - 1) * HOUR_MS;
  return {
    stretches: Array.from({ length: HOURS_SHOWN }, (_, index) => since + index * HOUR_MS),
    slices: store.usage.hourSlices(since).filter((slice) => (slice.at as number) <= thisHour),
    threads: store.usage.threadsSince(since),
  };
}

function days(store: Store, period: Exclude<UsagePeriod, "24h">, now: number): Span {
  const today = localDay(new Date(now));
  const since = period === "all" ? "" : daysBefore(now, PERIOD_DAYS[period] - 1);
  // A clock once set ahead must not leave rows past the chart's end.
  const slices = store.usage.daySlices(since).filter((slice) => (slice.at as string) <= today);
  const first = since || ((slices[0]?.at as string | undefined) ?? today);
  return { stretches: daysBetween(first, now), slices, threads: store.usage.threadsSinceDay(since) };
}

/** By the calendar, not by 24 hours: a clock change makes a day 23 or 25 of them. */
function daysBefore(now: number, count: number): string {
  const date = new Date(now);
  return localDay(new Date(date.getFullYear(), date.getMonth(), date.getDate() - count));
}

function daysBetween(first: string, now: number): string[] {
  const out: string[] = [];
  for (let back = 0; ; back++) {
    const day = daysBefore(now, back);
    if (day < first) return out.reverse();
    out.push(day);
  }
}

/** The names the agents' own pickers give their models. */
function modelNames(store: Store): (agent: string, model: string | null) => string {
  const byAgent = new Map<string, Map<string, string>>();
  return (agent, model) => {
    if (!model) return "Default";
    let names = byAgent.get(agent);
    if (!names) byAgent.set(agent, (names = namesIn(knownOptions(store.settings, agent) ?? [])));
    return names.get(model) ?? model;
  };
}

function namesIn(options: readonly SessionConfigOption[]): Map<string, string> {
  const models = options.find((option) => option.category === "model" || option.id === "model");
  if (models?.type !== "select") return new Map();
  const choices = models.options.flatMap((option) => ("options" in option ? option.options : [option]));
  return new Map(choices.map((choice) => [choice.value, choice.name]));
}

function usageRow(slice: UsageSlice, stretch: number, modelName: string, prices: RateTable): UsageRow {
  const rate = rateOf(prices, slice.model, modelName);
  const unpricedTokens =
    slice.unpricedInputTokens + slice.unpricedOutputTokens + slice.unpricedCachedTokens + slice.unpricedCacheWriteTokens;
  const estimatedUsd = rate && unpricedTokens > 0 ? estimate(slice, rate) : 0;
  return {
    stretch,
    agent: slice.agent,
    model: slice.model ?? "",
    modelName,
    turns: slice.turns,
    input: slice.inputTokens,
    cacheRead: slice.cachedTokens,
    cacheWrite: slice.cacheWriteTokens,
    output: slice.outputTokens,
    costUsd: slice.costUsd === null && !rate ? null : (slice.costUsd ?? 0) + estimatedUsd,
    estimatedUsd,
    unpricedTokens: rate ? 0 : unpricedTokens,
    savedUsd: rate?.cacheRead == null ? null : slice.cachedTokens * Math.max(0, rate.input - rate.cacheRead),
  };
}

/** The API price of the tokens no agent priced. */
function estimate(slice: UsageSlice, rate: ModelRate): number {
  return (
    slice.unpricedInputTokens * rate.input +
    slice.unpricedOutputTokens * rate.output +
    slice.unpricedCachedTokens * (rate.cacheRead ?? rate.input) +
    slice.unpricedCacheWriteTokens * (rate.cacheWrite ?? rate.input)
  );
}
