/**
 * "Add agent", laid out as t3code's "Add provider": pick an agent, give its
 * details, then sign in, all in one window. Another account of an agent, one
 * from the ACP registry and any program that speaks ACP are added the same way.
 */
import { useState } from "react";

import { agentActions, type AgentRow, useAgentRegistry } from "../../../loop/agents";
import { useMachineName } from "../../../loop/currentMachine";
import { Button } from "../../ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "../../ui/dialog";
import { Spinner } from "../../ui/spinner";
import { WizardSteps } from "../../ui/wizard";
import { type AgentChoice, type AgentTile, agentTiles, commandParts, firstTile, suggestedAccountName } from "./addableAgents";
import { AgentChoiceStep } from "./AgentChoiceStep";
import { type AgentDraft, AgentDetailsStep } from "./AgentDetailsStep";
import { AgentSignInStep } from "./AgentSignInStep";
import { variablesOf } from "./VariableRows";

const choiceName = (choice: AgentChoice): string => (choice.kind === "command" ? "Command" : choice.agent.name);
const choiceKey = (choice: AgentChoice): string => (choice.kind === "command" ? choice.kind : `${choice.kind}:${choice.agent.id}`);

/** What is still missing, in words for the person; null when it can be added. */
function problemOf(choice: AgentChoice, draft: AgentDraft): string | null {
  if (choice.kind === "registry") return null;
  if (!draft.name.trim()) return choice.kind === "account" ? "Give the account a name, like Work or Personal." : "Give the agent a name.";
  return choice.kind === "command" && commandParts(draft.command).length === 0 ? "Enter the command that starts the agent." : null;
}

function add(choice: AgentChoice, draft: AgentDraft): Promise<AgentRow> {
  const env = variablesOf(draft.variables);
  if (choice.kind === "registry") return agentActions.install(choice.agent.registryId);
  if (choice.kind === "account") return agentActions.addAccount(choice.agent.id, draft.name.trim(), env);
  const [command = "", ...args] = commandParts(draft.command);
  return agentActions.addCommand({ name: draft.name.trim(), command, args, env });
}

/** The agent being added: what was picked, what was typed about it, and saving it. */
function useNewAgent(agents: readonly AgentRow[], accountOf: AgentRow | undefined) {
  const draftFor = (choice: AgentChoice): AgentDraft => ({
    name: choice.kind === "account" ? suggestedAccountName(agents, choice.agent.id) : "",
    command: "",
    variables: [],
  });
  const [choice, setChoice] = useState<AgentChoice | null>(() => (accountOf ? { kind: "account", agent: accountOf } : null));
  const [draft, setDraft] = useState<AgentDraft>(() => draftFor(choice ?? { kind: "command" }));
  const [added, setAdded] = useState<AgentRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = async (work: () => Promise<AgentRow>) => {
    setSaving(true);
    setError(null);
    try {
      setAdded(await work());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSaving(false);
    }
  };
  return {
    choice,
    draft,
    added,
    saving,
    error,
    /** Going back to the same one finds what was typed about it. */
    pick: (next: AgentChoice) => {
      if (!choice || choiceKey(next) !== choiceKey(choice)) setDraft(draftFor(next));
      setChoice(next);
      setError(null);
    },
    change: (patch: Partial<AgentDraft>) => {
      setDraft((current) => ({ ...current, ...patch }));
      setError(null);
    },
    save: async () => {
      if (!choice || saving) return;
      const problem = problemOf(choice, draft);
      if (problem) setError(problem);
      else await finish(() => add(choice, draft));
    },
    /** An agent oren has but nobody uses yet needs no second account: it is switched on and signed in to. */
    setUp: (agent: AgentRow) => finish(async () => (agent.enabled ? agent : agentActions.setEnabled(agent.id, true))),
  };
}

export interface AddAgentDialogProps {
  readonly agents: readonly AgentRow[];
  readonly checking: boolean;
  /** Opens at the details of another account of this agent. */
  readonly accountOf?: AgentRow | undefined;
  readonly onClose: () => void;
}

export function AddAgentDialog({ agents, checking, accountOf, onClose }: AddAgentDialogProps) {
  const machine = useMachineName();
  const registry = useAgentRegistry(true);
  const [step, setStep] = useState(accountOf ? 1 : 0);
  const [picked, setPicked] = useState<string | undefined>(accountOf?.id);
  const agent = useNewAgent(agents, accountOf);
  const tiles = agentTiles(agents, registry.agents ?? []);
  const tile = tiles.find(({ key }) => key === picked) ?? firstTile(tiles);

  const openDetails = (choice: AgentChoice) => {
    agent.pick(choice);
    setStep(1);
  };
  const next = (from: AgentTile) => {
    const isWaiting = from.status === "Off" || from.status === "Not signed in";
    if (from.choice.kind === "account" && isWaiting) void agent.setUp(from.choice.agent);
    else openDetails(from.choice);
  };

  return (
    <Dialog onOpenChange={(open) => (open ? undefined : onClose())} open>
      <DialogPopup className="max-w-2xl">
        {agent.added ? (
          // The list's own row, once it has it: that one follows the sign-in.
          <AgentSignInStep agent={agents.find(({ id }) => id === agent.added?.id) ?? agent.added} checking={checking} onFinish={onClose} />
        ) : (
          <form
            className="contents"
            onSubmit={(event) => {
              event.preventDefault();
              if (step === 1) void agent.save();
              else if (tile) next(tile);
            }}
          >
            <DialogHeader>
              <DialogTitle>Add agent</DialogTitle>
              <DialogDescription>Add an agent or another account of one on {machine}.</DialogDescription>
              <WizardSteps
                current={step}
                disabled={agent.saving || !tile}
                onStepChange={(to) => (to === 0 ? setStep(0) : step === 0 && tile && next(tile))}
                steps={["Agent", "Details"]}
                summaries={[agent.choice ? choiceName(agent.choice) : null, null]}
              />
            </DialogHeader>
            <DialogPanel>
              {step === 1 && agent.choice ? (
                <AgentDetailsStep choice={agent.choice} draft={agent.draft} key={choiceKey(agent.choice)} onChange={agent.change} />
              ) : (
                <AgentChoiceStep
                  error={registry.error}
                  onChoose={openDetails}
                  onRetry={() => void registry.reload(true)}
                  onSelect={setPicked}
                  registry={registry.agents}
                  selected={tile?.key}
                  tiles={tiles}
                />
              )}
              {agent.error ? (
                <p className="mt-4 text-[13px] break-words text-destructive" role="alert">
                  {agent.error}
                </p>
              ) : null}
            </DialogPanel>
            <DialogFooter>
              <Button disabled={agent.saving} onClick={() => (step === 0 ? onClose() : setStep(0))} type="button" variant="ghost">
                {step === 0 ? "Cancel" : "Back"}
              </Button>
              <Button disabled={agent.saving || (step === 0 && !tile)} type="submit">
                {agent.saving ? <Spinner className="size-3.5" /> : null}
                {step === 0 ? "Next" : agent.saving ? "Adding…" : agent.choice?.kind === "account" ? "Add account" : "Add agent"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogPopup>
    </Dialog>
  );
}
