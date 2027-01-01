/** One question of a form: its choices or its input, and its free-text companion right under it. */
import { CheckIcon } from "lucide-react";
import { useState } from "react";

import { cn } from "~/lib/utils";
import type { Choice, Field, Values } from "./formFields";

function ChoiceRow({
  choice,
  multi,
  checked,
  busy,
  onToggle,
  onFocus,
}: {
  readonly choice: Choice;
  readonly multi: boolean;
  readonly checked: boolean;
  readonly busy: boolean;
  readonly onToggle: () => void;
  readonly onFocus: () => void;
}) {
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={checked}
      disabled={busy}
      onClick={onToggle}
      onFocus={onFocus}
      onMouseEnter={onFocus}
      className={cn(
        "-ml-1.5 flex w-[calc(100%+0.375rem)] items-start gap-2 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-accent/25 disabled:opacity-60",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-[3px] flex size-3.5 shrink-0 items-center justify-center border",
          multi ? "rounded-[3px]" : "rounded-full",
          checked ? "border-foreground/80 bg-foreground/85 text-background" : "border-muted-foreground/45",
        )}
      >
        {checked ? multi ? <CheckIcon className="size-2.5" strokeWidth={3} /> : <span className="size-1.5 rounded-full bg-background" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block", checked ? "text-foreground" : "text-foreground/80")}>{choice.label}</span>
        {choice.description ? (
          <span className="block text-[12px] text-muted-foreground/80 leading-snug">{choice.description}</span>
        ) : null}
      </span>
    </button>
  );
}

const inputClass =
  "w-full border-0 border-border/50 border-b bg-transparent px-0 py-1 text-[13px] outline-none placeholder:text-muted-foreground/80 focus:border-foreground/30";

export function FieldView({
  field,
  values,
  busy,
  onChange,
}: {
  readonly field: Field;
  readonly values: Values;
  readonly busy: boolean;
  readonly onChange: (key: string, value: unknown) => void;
}) {
  const value = values[field.key];
  const [focused, setFocused] = useState<string | null>(null);
  const selected = Array.isArray(value) ? value.map(String) : typeof value === "string" ? [value] : [];
  const preview = field.choices.find((choice) => choice.value === (focused ?? selected[0]))?.preview;
  return (
    <div className="flex flex-col gap-1.5">
      {field.heading ? (
        <div className="text-[11px] text-muted-foreground/80 uppercase tracking-wide">{field.heading}</div>
      ) : null}
      {field.question ? (
        <div className="text-foreground/90">
          {field.question}
          {field.required ? <span className="text-muted-foreground"> *</span> : null}
        </div>
      ) : null}
      {field.type === "single" || field.type === "multi" ? (
        <div className="flex flex-col gap-1" role={field.type === "multi" ? "group" : "radiogroup"}>
          {field.choices.map((choice) => (
            <ChoiceRow
              key={choice.value}
              choice={choice}
              multi={field.type === "multi"}
              checked={selected.includes(choice.value)}
              busy={busy}
              onFocus={() => setFocused(choice.value)}
              onToggle={() => {
                if (field.type === "multi") {
                  // From the latest state, not this render's: two quick ticks both count.
                  onChange(field.key, (previous: unknown) => {
                    const current = Array.isArray(previous) ? previous.map(String) : [];
                    return current.includes(choice.value)
                      ? current.filter((item) => item !== choice.value)
                      : [...current, choice.value];
                  });
                } else {
                  onChange(field.key, selected[0] === choice.value ? undefined : choice.value);
                }
              }}
            />
          ))}
          {preview ? (
            <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap rounded-md border border-border/50 bg-muted/25 p-2.5 font-mono text-[11.5px] leading-[1.55]">
              {preview}
            </pre>
          ) : null}
        </div>
      ) : field.type === "boolean" ? (
        <ChoiceRow
          choice={{ value: "true", label: "Yes" }}
          multi
          checked={value === true}
          busy={busy}
          onFocus={() => undefined}
          onToggle={() => onChange(field.key, value === true ? false : true)}
        />
      ) : (
        <input
          className={inputClass}
          disabled={busy}
          type={field.secret ? "password" : field.type === "number" ? "number" : "text"}
          value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
          onChange={(event) => onChange(field.key, event.target.value)}
        />
      )}
      {field.companion ? (
        <div className="flex flex-col">
          <input
            className={inputClass}
            disabled={busy}
            type={field.companion.secret ? "password" : "text"}
            placeholder={field.companion.placeholder ?? field.companion.title}
            value={typeof values[field.companion.key] === "string" ? (values[field.companion.key] as string) : ""}
            onChange={(event) => onChange(field.companion!.key, event.target.value)}
          />
        </div>
      ) : null}
    </div>
  );
}
