/** Editing an account of an agent: its name, and the variables it starts with. Adding one is AddAgentDialog's. */
import { useState } from "react";

import { agentActions, type AgentRow } from "../../../loop/agents";
import { Button } from "../../ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "../../ui/dialog";
import { Input } from "../../ui/input";
import { Spinner } from "../../ui/spinner";
import { accountHint } from "./AgentDetailsStep";
import { VariableRows, variableRows, variablesOf } from "./VariableRows";

export function AgentAccountDialog({
  agent,
  account,
  onClose,
}: {
  /** The agent the account belongs to. */
  agent: AgentRow;
  account: AgentRow;
  onClose: () => void;
}) {
  const [name, setName] = useState(account.account?.name ?? "");
  const [rows, setRows] = useState(() => variableRows(account.account?.env ?? {}));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!name.trim()) {
      setError("Give the account a name, like Work or Personal.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await agentActions.updateAccount(account.id, name.trim(), variablesOf(rows));
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit {account.name}</DialogTitle>
          <DialogDescription>{accountHint(agent)}</DialogDescription>
        </DialogHeader>
        <DialogPanel className="space-y-4">
          <div className="space-y-1.5">
            <div className="text-[13px] font-medium text-foreground">Name</div>
            <Input
              aria-label="Account name"
              autoFocus
              placeholder="Work"
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void save();
              }}
            />
            <p className="text-xs text-muted-foreground/80">
              Shown in the model picker as {agent.name} · {name.trim() || "Work"}.
            </p>
          </div>
          <VariableRows onChange={setRows} rows={rows} />
          {error ? (
            <p className="text-[13px] text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </DialogPanel>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={saving} onClick={() => void save()}>
            {saving ? <Spinner className="size-3.5" /> : null}
            Save
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
