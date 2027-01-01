/** The models a new job can run on, and what goes with the one that is picked. */
import { levelLabel } from "../loop/handlers/pickedOptions";

export interface Choices {
  /** `agent/model`, like `claude-code/opus`. */
  readonly model: string;
  readonly options: readonly { readonly id: string; readonly value: string | boolean }[];
}

interface Level {
  readonly id: string;
  readonly name: string;
}

/** A `catalog.list` row, as much of it as this reads. */
export interface CatalogRow {
  readonly id: string;
  readonly provider: string;
  /** With the agent's name before it: "Claude Code · Opus 5.6". */
  readonly name: string;
  readonly thinkingLevels?: readonly Level[];
  readonly currentThinking?: string;
}

export interface Model {
  readonly id: string;
  readonly agentId: string;
  readonly name: string;
  /** How hard it can be told to think; none when it can't be told. */
  readonly levels: readonly Level[];
  /** The level it is on when none is picked. */
  readonly usualLevel: string | undefined;
}

const AFTER_AGENT = " · ";

/** The agent's mark is beside it: "Opus 5.6". */
function withoutAgent(name: string): string {
  const at = name.indexOf(AFTER_AGENT);
  return at < 0 ? name : name.slice(at + AFTER_AGENT.length);
}

/** The option the composer keeps the thinking level under. */
const THINKING = "reasoningEffort";

export const agentOf = (model: string): string => model.split("/", 1)[0] ?? model;

export function modelsFrom(catalog: readonly CatalogRow[]): readonly Model[] {
  return catalog.map(({ id, provider, name, thinkingLevels = [], currentThinking }) => ({
    id,
    agentId: provider,
    name: withoutAgent(name),
    levels: thinkingLevels.map((level) => ({ id: level.id, name: levelLabel(level) })),
    usualLevel: currentThinking,
  }));
}

/** What the agent was last used with, on another of its models. A level that one doesn't have stays behind. */
export function withModel(last: Choices, { id, levels }: Model): Choices {
  return { model: id, options: last.options.filter((option) => option.id !== THINKING || levels.some((level) => level.id === option.value)) };
}

export function withLevel({ model, options }: Choices, level: string): Choices {
  return { model, options: [...options.filter(({ id }) => id !== THINKING), { id: THINKING, value: level }] };
}

export function levelOf({ options }: Choices, { levels, usualLevel }: Model): Level | undefined {
  const picked = options.find(({ id }) => id === THINKING)?.value;
  return levels.find(({ id }) => id === picked) ?? levels.find(({ id }) => id === usualLevel) ?? levels[0];
}

/** Every word somewhere in the agent's or the model's name. */
export function search(models: readonly Model[], query: string, nameOf: (agentId: string) => string): readonly Model[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return models.filter((model) => {
    const text = `${nameOf(model.agentId)} ${model.name} ${model.id}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
