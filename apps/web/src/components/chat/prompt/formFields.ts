/** An ACP form as questions, from its JSON schema, and its answers as the agent wants them back. */
import { rec, str } from "./records";

export interface Choice {
  readonly value: string;
  readonly label: string;
  readonly description?: string;
  readonly preview?: string;
}

export interface Field {
  readonly key: string;
  readonly heading?: string;
  readonly question?: string;
  readonly type: "single" | "multi" | "boolean" | "number" | "text";
  readonly choices: readonly Choice[];
  readonly secret: boolean;
  readonly required: boolean;
  /** Free-text companion: Claude's "Other", Codex's note. */
  readonly companion?: { readonly key: string; readonly title: string; readonly placeholder?: string; readonly secret: boolean };
}

/** Claude forwards an option's preview here (claude-agent-acp elicitation.ts). */
const CLAUDE_OPTION_META = "_claude/askUserQuestionOption";

function choicesOf(list: unknown): Choice[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    const record = rec(item);
    const value = record["const"];
    if (typeof value !== "string" && typeof value !== "number") return [];
    const preview = str(rec(rec(record["_meta"])[CLAUDE_OPTION_META])["preview"]);
    const description = str(record["description"]);
    return [
      {
        value: String(value),
        label: str(record["title"]) ?? String(value),
        ...(description ? { description } : {}),
        ...(preview ? { preview } : {}),
      },
    ];
  });
}

function enumChoices(list: unknown): Choice[] {
  return Array.isArray(list) ? list.map((value) => ({ value: String(value), label: String(value) })) : [];
}

/** The schema as questions, each with its free-text companion beside it. */
export function fieldsOf(schema: unknown): Field[] {
  const root = rec(schema);
  const properties = rec(root["properties"]);
  const required = new Set(Array.isArray(root["required"]) ? root["required"].map(String) : []);
  const keys = Object.keys(properties);
  const companionOf = new Map<string, string>();
  for (const key of keys) {
    const codex = rec(rec(rec(properties[key])["_meta"])["codex"]);
    const parent =
      typeof codex["questionId"] === "string" && codex["role"] === "user_note"
        ? codex["questionId"]
        : key.endsWith("_custom") && keys.includes(key.slice(0, -"_custom".length))
          ? key.slice(0, -"_custom".length)
          : undefined;
    if (parent && parent !== key) companionOf.set(key, parent);
  }
  const fields: Field[] = [];
  for (const key of keys) {
    if (companionOf.has(key)) continue;
    const property = rec(properties[key]);
    const codex = rec(rec(property["_meta"])["codex"]);
    const items = rec(property["items"]);
    const type: Field["type"] =
      property["type"] === "array"
        ? "multi"
        : property["oneOf"] || property["enum"]
          ? "single"
          : property["type"] === "boolean"
            ? "boolean"
            : property["type"] === "number" || property["type"] === "integer"
              ? "number"
              : "text";
    const choices =
      type === "multi"
        ? [...choicesOf(items["anyOf"] ?? items["oneOf"]), ...enumChoices(items["enum"])]
        : [...choicesOf(property["oneOf"]), ...enumChoices(property["enum"])];
    // Claude: title = the short header, description = the question. Codex
    // puts them the other way round.
    const isCodex = Object.keys(codex).length > 0;
    const title = str(property["title"]);
    const description = str(property["description"]);
    const companionKey = [...companionOf].find(([, parent]) => parent === key)?.[0];
    const companion = companionKey ? rec(properties[companionKey]) : undefined;
    const heading = isCodex ? description : title;
    const question = isCodex ? title : description;
    fields.push({
      key,
      ...(heading ? { heading } : {}),
      ...(question ? { question } : {}),
      type,
      choices,
      secret: codex["isSecret"] === true,
      required: required.has(key),
      ...(companionKey && companion
        ? {
            companion: {
              key: companionKey,
              title: str(companion["title"]) ?? "Other",
              ...(str(companion["description"]) ? { placeholder: str(companion["description"])! } : {}),
              secret: rec(rec(companion["_meta"])["codex"])["isSecret"] === true,
            },
          }
        : {}),
    });
  }
  return fields;
}

export type Values = Record<string, unknown>;

export function isAnswered(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "string") return value.trim() !== "";
  return value !== undefined && value !== null;
}

/** What the form sends: answered fields only, numbers as numbers. */
export function contentOf(fields: readonly Field[], values: Values): Record<string, unknown> {
  const content: Record<string, unknown> = {};
  for (const field of fields) {
    const value = values[field.key];
    if (isAnswered(value)) {
      content[field.key] = field.type === "number" ? Number(value) : typeof value === "string" ? value.trim() : value;
    }
    const companion = field.companion ? values[field.companion.key] : undefined;
    if (field.companion && typeof companion === "string" && companion.trim()) {
      content[field.companion.key] = companion.trim();
    }
  }
  return content;
}
