/**
 * What the agent is waiting on you for, the way Delta draws it: a card in the
 * conversation just above the input, "Waiting" in its corner, answered in
 * place. Three kinds (loop/prompts.ts):
 *
 * - permission — the tool call (command, diff, plan…) and every option the
 *   agent offered, by its own name. Claude and Codex both send several
 *   options of one kind, so none are merged or renamed.
 * - form — any ACP form elicitation: Claude's AskUserQuestion, Codex's
 *   request_user_input, an MCP server's form. Drawn from the JSON schema
 *   itself: a choice becomes radios, a multi-choice checkboxes, the rest
 *   inputs; each question's free-text companion (Claude's `<id>_custom`,
 *   Codex's note field) sits right under it; Claude's option previews show
 *   for the focused option. Submit / Decline / Dismiss, as ACP's
 *   accept / decline / cancel.
 * - url — a page to open (a sign-in), finished on the agent's side.
 */
import {
  CheckIcon,
  CircleHelpIcon,
  ExternalLinkIcon,
  FileDiffIcon,
  ShieldQuestionIcon,
  SquareTerminalIcon,
  XIcon,
} from "lucide-react";
import { memo, useMemo, useState, type ReactNode } from "react";

import { cn } from "~/lib/utils";
import {
  type FormPrompt,
  type PermissionOption,
  type PermissionPrompt,
  type Prompt,
  type PromptAnswer,
  respondToPrompt,
  type UrlPrompt,
  usePrompts,
} from "../../loop/prompts";
import { FieldView } from "./prompt/FieldView";
import { contentOf, fieldsOf, isAnswered, type Values } from "./prompt/formFields";
import { PermissionDetail } from "./prompt/PermissionDetail";

/** Every prompt the thread's agent is waiting on, oldest first. */
export const PromptCards = memo(function PromptCards({
  sessionId,
  className,
}: {
  readonly sessionId: string | null;
  /** Replaces the timeline's indent, for prompts shown elsewhere (Settings → Agents). */
  readonly className?: string;
}) {
  const prompts = usePrompts(sessionId);
  if (prompts.length === 0) return null;
  return (
    <div className={className ?? "mb-2 flex flex-col gap-2 ps-[35px]"} data-prompt-cards="true">
      {prompts.map((prompt) => (
        <PromptCard key={prompt.id} prompt={prompt} />
      ))}
    </div>
  );
});

function PromptCard({ prompt }: { readonly prompt: Prompt }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const answer = (value: PromptAnswer) => {
    setBusy(true);
    setError(null);
    respondToPrompt(prompt, value).catch((cause: unknown) => {
      setBusy(false);
      setError(cause instanceof Error ? cause.message : "Couldn't send the answer.");
    });
  };
  return (
    <section
      aria-label="The agent is waiting on you"
      className="max-w-3xl text-[13px]"
      data-prompt-kind={prompt.kind}
    >
      {prompt.kind === "permission" ? (
        <PermissionBody prompt={prompt} busy={busy} onAnswer={answer} />
      ) : prompt.kind === "form" ? (
        <FormBody prompt={prompt} busy={busy} onAnswer={answer} />
      ) : (
        <UrlBody prompt={prompt} busy={busy} onAnswer={answer} />
      )}
      {error ? <p className="ml-[22px] pl-3 pt-1 text-[12px] text-destructive">{error}</p> : null}
    </section>
  );
}

/** The row the prompt hangs off, drawn like the timeline's tool and thinking rows. */
function Header({ icon, children }: { readonly icon: ReactNode; readonly children: ReactNode }) {
  return (
    <div className="flex max-w-full items-start gap-2 px-1 py-1">
      <span className="mt-[3px] shrink-0 text-amber-500/90 dark:text-amber-400/90 [&_svg]:size-3.5">{icon}</span>
      <div className="min-w-0 text-foreground/85">
        {children}
        <span className="ml-2 text-[12px] text-muted-foreground/80">waiting</span>
      </div>
    </div>
  );
}

/** Everything under the row, on the thin rule the timeline indents details with. */
function Indent({ children }: { readonly children: ReactNode }) {
  return <div className="ml-[11px] border-border/50 border-l pl-[18px]">{children}</div>;
}

/* ---------------------------------------------------------------- permission */

function permissionIcon(prompt: PermissionPrompt) {
  if (prompt.toolKind === "execute") return <SquareTerminalIcon aria-hidden className="size-4" />;
  if (prompt.toolKind === "edit" || prompt.toolKind === "delete" || prompt.toolKind === "move") {
    return <FileDiffIcon aria-hidden className="size-4" />;
  }
  return <ShieldQuestionIcon aria-hidden className="size-4" />;
}

function OptionButton({
  option,
  primary,
  busy,
  onPick,
}: {
  readonly option: PermissionOption;
  readonly primary: boolean;
  readonly busy: boolean;
  readonly onPick: () => void;
}) {
  const allow = option.kind === "allow_once" || option.kind === "allow_always";
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onPick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-left text-[13px] transition-colors hover:bg-accent/40 disabled:opacity-40",
        primary ? "bg-accent/45 text-foreground" : allow ? "text-foreground/80" : "text-muted-foreground/80 hover:text-foreground",
      )}
    >
      {allow ? (
        <CheckIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground/80" />
      ) : (
        <XIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground/80" />
      )}
      {option.name}
    </button>
  );
}

function PermissionBody({
  prompt,
  busy,
  onAnswer,
}: {
  readonly prompt: PermissionPrompt;
  readonly busy: boolean;
  readonly onAnswer: (answer: PromptAnswer) => void;
}) {
  // The agent's own order; the first allow is the one the eye should land on.
  const primaryId = prompt.options.find((option) => option.kind === "allow_once")?.optionId;
  return (
    <>
      <Header icon={permissionIcon(prompt)}>{prompt.title}</Header>
      <Indent>
      <div className="pt-0.5">
        <PermissionDetail prompt={prompt} />
      </div>
      <div className="-ml-2 flex flex-wrap items-center gap-0.5 pt-1.5">
        {prompt.options.map((option) => (
          <OptionButton
            key={option.optionId}
            option={option}
            primary={option.optionId === primaryId}
            busy={busy}
            onPick={() => onAnswer({ optionId: option.optionId })}
          />
        ))}
      </div>
      </Indent>
    </>
  );
}

/* ---------------------------------------------------------------------- form */

export function FormBody({
  prompt,
  busy,
  onAnswer,
}: {
  readonly prompt: FormPrompt;
  readonly busy: boolean;
  readonly onAnswer: (answer: PromptAnswer) => void;
}) {
  const fields = useMemo(() => fieldsOf(prompt.schema), [prompt.schema]);
  const [values, setValues] = useState<Values>({});
  // A required question counts as answered by its companion too (Codex's note).
  const missing = fields.some(
    (field) =>
      field.required &&
      !isAnswered(values[field.key]) &&
      !(field.companion && isAnswered(values[field.companion.key])),
  );
  const submit = () => onAnswer({ action: "accept", content: contentOf(fields, values) });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!missing && !busy) submit();
      }}
    >
      <Header icon={<CircleHelpIcon aria-hidden className="size-4" />}>{prompt.message}</Header>
      <Indent>
      <div className="flex flex-col gap-3.5 pt-1">
        {fields.map((field) => (
          <FieldView
            key={field.key}
            field={field}
            values={values}
            busy={busy}
            onChange={(key, value) =>
              setValues((current) => ({
                ...current,
                [key]: typeof value === "function" ? (value as (previous: unknown) => unknown)(current[key]) : value,
              }))
            }
          />
        ))}
      </div>
      <div className="-ml-2 flex items-center gap-0.5 pt-2">
        <FooterButton type="submit" emphasis disabled={busy || missing} icon={<CheckIcon className="size-3.5" />}>
          Submit
        </FooterButton>
        <FooterButton disabled={busy} icon={<XIcon className="size-3.5" />} onClick={() => onAnswer({ action: "decline" })}>
          Decline
        </FooterButton>
        <FooterButton disabled={busy} onClick={() => onAnswer({ action: "cancel" })}>
          Dismiss
        </FooterButton>
      </div>
      </Indent>
    </form>
  );
}

function FooterButton({
  icon,
  children,
  type = "button",
  emphasis = false,
  disabled,
  onClick,
}: {
  readonly emphasis?: boolean;
  readonly icon?: ReactNode;
  readonly children: ReactNode;
  readonly type?: "button" | "submit";
  readonly disabled?: boolean;
  readonly onClick?: () => void;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] transition-colors hover:bg-accent/40 hover:text-foreground disabled:opacity-40 disabled:hover:bg-transparent [&_svg]:text-muted-foreground/80",
        emphasis ? "bg-accent/45 text-foreground" : "text-muted-foreground/80",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

/* ----------------------------------------------------------------------- url */

function UrlBody({
  prompt,
  busy,
  onAnswer,
}: {
  readonly prompt: UrlPrompt;
  readonly busy: boolean;
  readonly onAnswer: (answer: PromptAnswer) => void;
}) {
  return (
    <>
      <Header icon={<ExternalLinkIcon aria-hidden className="size-4" />}>{prompt.message}</Header>
      <Indent>
      <div className="truncate rounded-md border border-border/50 bg-muted/25 px-2.5 py-1.5 font-mono text-[11.5px]">
        {prompt.url}
      </div>
      <div className="-ml-2 flex items-center gap-0.5 pt-1.5">
        <FooterButton
          emphasis
          disabled={busy}
          icon={<ExternalLinkIcon className="size-3.5" />}
          onClick={() => window.open(prompt.url, "_blank", "noopener")}
        >
          Open
        </FooterButton>
        <FooterButton disabled={busy} icon={<CheckIcon className="size-3.5" />} onClick={() => onAnswer({ action: "accept" })}>
          Done
        </FooterButton>
        <FooterButton disabled={busy} onClick={() => onAnswer({ action: "cancel" })}>
          Cancel
        </FooterButton>
      </div>
      </Indent>
    </>
  );
}
