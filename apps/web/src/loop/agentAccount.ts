/**
 * What oren core knows about each agent beyond its chats: the agent-level
 * settings oren offers (compaction), and each agent's plan usage.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { useCurrentMachineId } from "./currentMachine";
import { useMachineRead } from "./machineReads";
import { loopCall } from "./transport";

export interface AgentSettingValue {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly value: boolean;
}

export interface QuotaMeter {
  readonly meterId: string;
  readonly label?: string | null;
  readonly usedPercent?: number | null;
  readonly window?: string | null;
  readonly resetsAt?: string | null;
}

export interface QuotaPool {
  readonly poolId: string;
  readonly label?: string | null;
  readonly description?: string | null;
  /** The account's usage page, where the agent has one. */
  readonly url?: string | null;
  readonly state?: "available" | "exhausted" | "unavailable" | null;
  readonly meters: readonly QuotaMeter[];
}

export interface AgentQuota {
  readonly agentId: string;
  readonly name: string;
  /** The agent an account belongs to, and its mark; absent from an older oren. */
  readonly kind?: string;
  readonly icon?: string;
  /** Absent when the agent could not be asked (it failed to start). */
  readonly pools?: readonly QuotaPool[];
  readonly checkedAt?: number;
}

/** One read of the machine oren shows, with a way to read it again. Another machine starts it over. */
export function useCoreRead<T>(method: string, params: Record<string, unknown>, fallback: T) {
  const [value, setValue] = useState<T>(fallback);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(params);
  const machineId = useCurrentMachineId();
  const shown = useRef(machineId);
  const reads = useRef(0);
  const reload = useCallback(async () => {
    const own = ++reads.current;
    setLoading(true);
    const answer = await loopCall<T>(method, JSON.parse(key) as Record<string, unknown>).catch(() => undefined);
    // Only the newest read counts: this one may be about the machine or the agent picked before.
    if (own !== reads.current) return;
    if (answer !== undefined) setValue(answer);
    setLoading(false);
  }, [method, key, machineId]); // eslint-disable-line react-hooks/exhaustive-deps -- another machine is another read
  useEffect(() => {
    if (shown.current === machineId) return;
    shown.current = machineId;
    setValue(fallback);
  }, [machineId]); // eslint-disable-line react-hooks/exhaustive-deps
  useMachineRead(reload);
  return { value, loading, reload };
}

const NO_SETTINGS: readonly AgentSettingValue[] = [];
const NO_QUOTA: readonly AgentQuota[] = [];

export function useAgentSettings() {
  const { value, reload } = useCoreRead("settings.list", {}, NO_SETTINGS);
  const set = useCallback(
    async (key: string, next: boolean) => {
      await loopCall("settings.set", { key, value: next });
      await reload();
    },
    [reload],
  );
  return { settings: value, set };
}

/** Every enabled agent's plan usage, or just `agentId`'s — asking one never starts the others. */
export function useAgentQuota(agentId?: string) {
  return useCoreRead("quota.status", agentId === undefined ? {} : { agentId }, NO_QUOTA);
}
