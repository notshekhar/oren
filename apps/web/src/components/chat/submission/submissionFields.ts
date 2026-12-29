/** What a submitted form says, as short labelled lines a person can read. */
import type { UiSubmission } from "@oren/genui/submission";

export type FieldValue =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "picks"; readonly picks: readonly string[] }
  | { readonly kind: "empty" };

export interface SubmissionField {
  readonly label: string;
  readonly value: FieldValue;
}

export interface SubmissionView {
  /** The button pressed or the option picked. */
  readonly answer: string | null;
  readonly fields: readonly SubmissionField[];
}

/** A longer answer is text somebody wrote: it gets a line of its own instead of a chip. */
const CHIP_MAX_CHARS = 40;

export function submissionView({ result, state }: UiSubmission): SubmissionView {
  // An older form repeats its fields in the result; the state beside it holds the rest of the UI, not answers.
  if (isRecord(result)) return { answer: null, fields: fieldsOf(result) };
  const value = valueOf(result);
  if (value.kind === "empty") return { answer: null, fields: fieldsOf(state) };
  if (value.kind === "text" && value.text.length <= CHIP_MAX_CHARS) return { answer: value.text, fields: fieldsOf(state) };
  return { answer: null, fields: [{ label: "Answer", value }, ...fieldsOf(state)] };
}

/** All of it on one line, for places with room for only that. */
export function submissionText(submission: UiSubmission): string {
  const { answer, fields } = submissionView(submission);
  const filled = fields.filter(({ value }) => value.kind !== "empty");
  // One field speaks for itself; its button would only add noise.
  if (filled.length === 1) return textOf(filled[0]!.value);
  if (filled.length > 1) return filled.map(({ label, value }) => `${label}: ${textOf(value)}`).join(" · ");
  return answer ?? "";
}

function textOf(value: FieldValue): string {
  if (value.kind === "empty") return "";
  return (value.kind === "picks" ? value.picks.join(", ") : value.text).replace(/\s+/g, " ");
}

/** Groups of fields (`/form/region`) are opened one level, so each field gets its own line. */
function fieldsOf(values: Record<string, unknown>): SubmissionField[] {
  return Object.entries(values).flatMap(([name, value]) =>
    isRecord(value)
      ? Object.entries(value).map(([inner, innerValue]) => ({ label: labelOf(inner), value: valueOf(innerValue) }))
      : [{ label: labelOf(name), value: valueOf(value) }],
  );
}

function valueOf(value: unknown): FieldValue {
  if (value === null || value === undefined || value === "") return { kind: "empty" };
  if (typeof value === "boolean") return { kind: "text", text: value ? "Yes" : "No" };
  // What a ticked checkbox without a value of its own sends.
  if (value === "on") return { kind: "text", text: "Yes" };
  if (Array.isArray(value)) return picksOf(value);
  if (typeof value === "object") return { kind: "text", text: JSON.stringify(value) };
  return { kind: "text", text: String(value) };
}

function picksOf(values: readonly unknown[]): FieldValue {
  if (values.length === 0) return { kind: "empty" };
  if (values.some((value) => typeof value === "object")) return { kind: "text", text: `${values.length} items` };
  return { kind: "picks", picks: values.map(String) };
}

/** `first_name`, `firstName` and `first-name` all read "First name". */
function labelOf(name: string): string {
  const words = name
    .replace(/([a-z\d])([A-Z])/g, (_match, end: string, start: string) => `${end} ${start.toLowerCase()}`)
    .replace(/[_-]+/g, " ")
    .trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
