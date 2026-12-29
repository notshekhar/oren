/**
 * A form or a choice the person sent from a page in the chat. It travels as
 * text the agent can read (packages/genui/src/submission.ts); here it is drawn
 * as what they filled in: a card in the thread, a line where it waits.
 */
import type { UiSubmission } from "@oren/genui/submission";
import { CheckIcon, ClipboardCheckIcon } from "lucide-react";
import { useState } from "react";

import { submissionText, submissionView, type FieldValue } from "./submissionFields";

type Submission = UiSubmission & { readonly title: string };

/** Past this many fields the card shows the first ones and a "Show all". */
const FIELDS_SHOWN = 8;

export function SubmissionCard({ submission }: { readonly submission: Submission }) {
  const { answer, fields } = submissionView(submission);
  const [all, setAll] = useState(false);
  const shown = all ? fields : fields.slice(0, FIELDS_SHOWN);
  return (
    <div className="w-fit min-w-64 max-w-[560px] overflow-hidden rounded-xl border border-border bg-card/60 text-[13px]" data-ui-submission="">
      <div className="flex min-w-0 items-center gap-2 px-3 py-2">
        <ClipboardCheckIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate font-medium text-foreground/90">{submission.title}</span>
        {answer ? (
          <span className="ms-3 inline-flex h-5 shrink-0 items-center gap-1 rounded-lg bg-chip-green px-1.5 font-medium text-[11px] text-chip-green-foreground">
            <CheckIcon aria-hidden className="size-3" />
            {answer}
          </span>
        ) : null}
      </div>
      {shown.length > 0 ? (
        <dl className="grid grid-cols-[fit-content(10rem)_minmax(0,1fr)] gap-x-4 gap-y-1.5 border-border/60 border-t px-3 py-2.5">
          {shown.map(({ label, value }, index) => (
            <div className="contents" key={`${index}-${label}`}>
              <dt className="wrap-break-word text-muted-foreground">{label}</dt>
              <dd className="min-w-0 text-foreground/90">
                <Value value={value} />
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {fields.length > FIELDS_SHOWN ? (
        <button
          className="mx-3 mb-2 cursor-pointer rounded-sm text-[12px] text-muted-foreground outline-hidden transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => setAll((value) => !value)}
          type="button"
        >
          {all ? "Show less" : `Show all ${fields.length}`}
        </button>
      ) : null}
    </div>
  );
}

function Value({ value }: { readonly value: FieldValue }) {
  if (value.kind === "empty") return <span className="text-muted-foreground/60">Left empty</span>;
  if (value.kind === "text") return <span className="block max-h-60 overflow-y-auto whitespace-pre-wrap wrap-break-word">{value.text}</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {value.picks.map((pick, index) => (
        <span className="rounded-md bg-muted px-1.5 py-px text-[12px]" key={`${index}-${pick}`}>
          {pick}
        </span>
      ))}
    </span>
  );
}

/** One line of it, for the queue above the composer; the line itself is cut by whoever holds it. */
export function SubmissionLine({ submission }: { readonly submission: Submission }) {
  const text = submissionText(submission);
  return (
    <>
      <ClipboardCheckIcon aria-hidden className="me-1.5 inline size-3 align-[-1.5px]" />
      <span className="font-medium text-foreground/80">{submission.title}</span>
      {text ? <span className="ms-1.5">{text}</span> : null}
    </>
  );
}
