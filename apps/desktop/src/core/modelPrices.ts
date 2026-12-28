/**
 * What models cost per token at their makers' API prices, for turns whose
 * agent reports tokens but no cost (Codex, Antigravity).
 *
 * From LiteLLM's public price table, the one t3code prices with. It is read at
 * most once a day and kept on disk, trimmed to what oren uses; the request
 * says nothing about the person or their usage. A model it doesn't list has no
 * price here, and Usage says so rather than guessing one.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const PRICES_URL = "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** With no copy yet the page waits for the first one, so not for long. */
const FETCH_TIMEOUT_MS = 8_000;

/** Dollars per token. */
export interface ModelRate {
  readonly input: number;
  readonly output: number;
  /** Null when the maker publishes none: cached tokens are then priced as input, and save nothing known. */
  readonly cacheRead: number | null;
  readonly cacheWrite: number | null;
}

export type RateTable = Readonly<Record<string, ModelRate>>;

const price = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);

/** The makers' own entries: one with a slash is a reseller's price for the same model. */
export function parsePrices(text: string): RateTable {
  const table: Record<string, ModelRate> = {};
  for (const [model, entry] of Object.entries(JSON.parse(text) as Record<string, Record<string, unknown> | null>)) {
    if (model.includes("/")) continue;
    const input = price(entry?.["input_cost_per_token"]);
    const output = price(entry?.["output_cost_per_token"]);
    if (input === null || output === null) continue;
    table[model] = {
      input,
      output,
      cacheRead: price(entry?.["cache_read_input_token_cost"]),
      cacheWrite: price(entry?.["cache_creation_input_token_cost"]),
    };
  }
  return table;
}

export class ModelPrices {
  readonly #cachePath: string;
  readonly #fetch: typeof fetch;
  #table: RateTable | undefined;
  #loading: Promise<void> | undefined;

  constructor(cachePath: string, fetchImpl: typeof fetch = fetch) {
    this.#cachePath = cachePath;
    this.#fetch = fetchImpl;
  }

  /** The prices: the kept copy at once, refreshed behind when it is a day old; empty when there is none to be had. */
  async table(): Promise<RateTable> {
    this.#table ??= this.#readCache();
    if (!this.#fresh()) {
      this.#loading ??= this.#download().finally(() => {
        this.#loading = undefined;
      });
      if (!this.#table) await this.#loading;
    }
    return this.#table ?? {};
  }

  async #download(): Promise<void> {
    try {
      const response = await this.#fetch(PRICES_URL, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!response.ok) return;
      const table = parsePrices(await response.text());
      mkdirSync(dirname(this.#cachePath), { recursive: true });
      writeFileSync(this.#cachePath, JSON.stringify(table));
      this.#table = table;
    } catch {
      // Offline: the last copy, however old, still estimates; without one, costs stay unpriced.
    }
  }

  #fresh(): boolean {
    try {
      return Date.now() - statSync(this.#cachePath).mtimeMs < MAX_AGE_MS;
    } catch {
      return false;
    }
  }

  #readCache(): RateTable | undefined {
    try {
      return JSON.parse(readFileSync(this.#cachePath, "utf8")) as RateTable;
    } catch {
      return undefined;
    }
  }
}

/** Claude's picker offers families ("opus"); the name beside one says which model it is today ("Opus 5.6"). */
const CLAUDE_NAME = /\b(opus|sonnet|haiku|fable) (\d+)(?:\.(\d+))?/i;

/** The rate of the model an agent calls `model` and shows as `name`; undefined when the table has none. */
export function rateOf(table: RateTable, model: string | null, name: string): ModelRate | undefined {
  // `opencode/deepseek-v4.1` and `opus[1m]` are the model with a provider or a window size added.
  const id = (model ?? "").replace(/\[[^\]]*\]$/, "").split("/").at(-1)!;
  const claude = CLAUDE_NAME.exec(name);
  const claudeId = claude && ["claude", claude[1]!.toLowerCase(), claude[2], claude[3]].filter(Boolean).join("-");
  return own(table, id) ?? (claudeId ? own(table, claudeId) : undefined);
}

function own(table: RateTable, id: string): ModelRate | undefined {
  return Object.hasOwn(table, id) ? table[id] : undefined;
}
