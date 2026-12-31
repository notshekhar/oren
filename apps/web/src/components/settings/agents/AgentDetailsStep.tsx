/** Second step of "Add agent": what oren needs to know about the one picked. */
import { ChevronRightIcon, ExternalLinkIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import type { AgentRow, RegistryAgentRow } from "../../../loop/agents";
import { cn } from "~/lib/utils";
import { Button } from "../../ui/button";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../../ui/collapsible";
import { Input } from "../../ui/input";
import type { AgentChoice } from "./addableAgents";
import { AgentMark } from "./AgentMark";
import { type Variable, VariableRows } from "./VariableRows";

export interface AgentDraft {
  readonly name: string;
  /** The whole line that starts it, for an agent added by its command. */
  readonly command: string;
  readonly variables: readonly Variable[];
}

/** What tells an account of `agent` apart from the agent itself. */
export function accountHint(agent: AgentRow): string {
  return agent.homeVariable
    ? `oren gives the account its own ${agent.homeVariable} folder, so it signs in separately. Your own setup (instructions, skills, settings) is shared with it.`
    : `oren doesn't know where ${agent.name} keeps its sign-in, so the account's own variables are what tell it apart: an API key, or the variable that moves ${agent.name}'s config folder.`;
}

function Field({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-[13px] font-medium text-foreground">{title}</span>
      {children}
      {hint ? <span className="block text-xs text-muted-foreground/80">{hint}</span> : null}
    </label>
  );
}

function AgentLink({ href, children }: { href: string | undefined; children: string }) {
  if (!href) return null;
  return (
    <Button render={<a href={href} rel="noreferrer" target="_blank" />} size="sm" variant="outline">
      {children}
      <ExternalLinkIcon className="size-3.5" />
    </Button>
  );
}

function RegistryDetails({ agent }: { agent: RegistryAgentRow }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <AgentMark icon={agent.icon} id={agent.id} name={agent.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{agent.name}</p>
          <p className="text-xs text-muted-foreground tabular-nums">Version {agent.version}</p>
        </div>
        <AgentLink href={agent.website}>Docs</AgentLink>
        <AgentLink href={agent.repository}>Source</AgentLink>
      </div>
      {agent.description ? <p className="text-[13px] text-muted-foreground">{agent.description}</p> : null}
      <p className="text-[13px] text-muted-foreground">oren downloads it and keeps it up to date from here. You sign in next.</p>
    </div>
  );
}

function Advanced({ startsOpen, children }: { startsOpen: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(startsOpen);
  return (
    <Collapsible onOpenChange={setOpen} open={open}>
      <CollapsibleTrigger render={<Button className="-ms-2" size="sm" variant="ghost" />}>
        <ChevronRightIcon className={cn("size-3.5 transition-transform", open && "rotate-90")} />
        Advanced
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div className="p-px pt-2">{children}</div>
      </CollapsiblePanel>
    </Collapsible>
  );
}

export function AgentDetailsStep({
  choice,
  draft,
  onChange,
}: {
  readonly choice: AgentChoice;
  readonly draft: AgentDraft;
  readonly onChange: (patch: Partial<AgentDraft>) => void;
}) {
  if (choice.kind === "registry") return <RegistryDetails agent={choice.agent} />;
  const agent = choice.kind === "account" ? choice.agent : undefined;
  return (
    <div className="space-y-4">
      {agent ? <p className="text-[13px] text-muted-foreground">{accountHint(agent)}</p> : null}
      <Field title="Name" {...(agent ? { hint: `Shown in the model picker as ${agent.name} · ${draft.name.trim() || "Work"}.` } : {})}>
        <Input
          autoFocus
          onChange={(event) => onChange({ name: event.target.value })}
          onFocus={(event) => event.target.select()}
          placeholder={agent ? "Work" : "My agent"}
          value={draft.name}
        />
      </Field>
      {agent ? null : (
        <Field hint="Any program on this computer that speaks ACP, with its arguments." title="Command">
          <Input
            className="font-mono"
            onChange={(event) => onChange({ command: event.target.value })}
            placeholder="my-agent acp"
            spellCheck={false}
            value={draft.command}
          />
        </Field>
      )}
      {/* Without a folder of its own, the variables are what makes it another account. */}
      <Advanced startsOpen={agent !== undefined && !agent.homeVariable}>
        <VariableRows onChange={(variables) => onChange({ variables })} rows={draft.variables} />
      </Advanced>
    </div>
  );
}
