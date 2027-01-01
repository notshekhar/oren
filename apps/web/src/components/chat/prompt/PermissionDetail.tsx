/** What the agent wants to do, in full: the command, the change or the plan. */
import { FileDiffIcon } from "lucide-react";

import { cn } from "~/lib/utils";
import type { PermissionPrompt } from "../../../loop/prompts";
import { rec, str } from "./records";

interface DiffContent {
  readonly path: string;
  readonly oldText: string | null;
  readonly newText: string;
}

function diffsOf(content: unknown): DiffContent[] {
  if (!Array.isArray(content)) return [];
  return content.flatMap((item) => {
    const record = rec(item);
    if (record["type"] !== "diff" || typeof record["newText"] !== "string") return [];
    return [
      {
        path: String(record["path"] ?? ""),
        oldText: typeof record["oldText"] === "string" ? record["oldText"] : null,
        newText: record["newText"],
      },
    ];
  });
}

/** The changed lines of a diff, with the unchanged run around them trimmed. */
function changedLines(diff: DiffContent): { sign: "+" | "-" | " "; text: string }[] {
  const before = diff.oldText === null ? [] : diff.oldText.split("\n");
  const after = diff.newText.split("\n");
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let endBefore = before.length;
  let endAfter = after.length;
  while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) {
    endBefore--;
    endAfter--;
  }
  const context = (lines: string[]) => lines.map((text) => ({ sign: " " as const, text }));
  return [
    ...context(before.slice(Math.max(0, start - 2), start)),
    ...before.slice(start, endBefore).map((text) => ({ sign: "-" as const, text })),
    ...after.slice(start, endAfter).map((text) => ({ sign: "+" as const, text })),
    ...context(after.slice(endAfter, endAfter + 2)),
  ];
}

export function PermissionDetail({ prompt }: { readonly prompt: PermissionPrompt }) {
  const input = rec(prompt.rawInput);
  const command = str(input["command"]) ?? (Array.isArray(input["command"]) ? input["command"].join(" ") : undefined);
  const diffs = diffsOf(prompt.content);
  const plan = str(input["plan"]);
  const box = "max-h-72 overflow-auto rounded-md border border-border/50 bg-muted/25 font-mono text-[11.5px] leading-[1.55]";
  if (command) {
    return <pre className={cn(box, "whitespace-pre-wrap break-all p-2.5")}>$ {command}</pre>;
  }
  if (diffs.length > 0) {
    return (
      <div className="flex flex-col gap-2">
        {diffs.map((diff, index) => (
          <div key={`${diff.path}-${index}`} className={box}>
            <div className="sticky top-0 flex items-center gap-1.5 border-border/50 border-b bg-muted/60 px-2.5 py-1 text-muted-foreground/80">
              <FileDiffIcon aria-hidden className="size-3.5" />
              <span className="truncate">{diff.path}</span>
            </div>
            <div className="py-1">
              {changedLines(diff).map((line, lineIndex) => (
                <div
                  key={lineIndex}
                  className={cn(
                    "whitespace-pre-wrap break-all px-2.5",
                    line.sign === "+" && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                    line.sign === "-" && "bg-red-500/10 text-red-700 dark:text-red-300",
                  )}
                >
                  {line.sign} {line.text}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (plan) {
    return <div className={cn(box, "whitespace-pre-wrap p-2.5 font-sans text-[13px] leading-relaxed")}>{plan}</div>;
  }
  const path = str(input["file_path"]) ?? str(input["path"]) ?? str(input["url"]);
  if (path) return <pre className={cn(box, "whitespace-pre-wrap break-all p-2.5")}>{path}</pre>;
  if (Object.keys(input).length === 0) return null;
  return <pre className={cn(box, "whitespace-pre-wrap break-all p-2.5")}>{JSON.stringify(input, null, 2)}</pre>;
}
