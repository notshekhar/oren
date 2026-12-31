/**
 * Settings → Agents: every agent oren runs, and adding more.
 *
 * Each agent shows what it is running (version, and whether a newer one is
 * out), whether it is signed in and as whom, and its actions: sign in (with
 * each method the agent offers), sign out, update, switch off, remove, and
 * add another account of it, listed under it. A sign-in the agent runs itself
 * can ask for a link to be opened or a code to be entered; those prompts show
 * under the agent. New agents and accounts come in through "Add agent"
 * (agents/AddAgentDialog). Below, the agents' own switches (compaction).
 */
import { ChevronDownIcon, PlusIcon, RefreshCwIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { onMachine } from "../../loop/machines";
import { cn } from "~/lib/utils";
import { useAgentSettings } from "../../loop/agentAccount";
import {
  agentActions,
  agentPromptSession,
  canUpdate,
  outdatedAgents,
  type AgentRow,
  useAgents,
} from "../../loop/agents";
import { currentMachineId } from "../../loop/currentMachine";
import { PromptCards } from "../chat/PromptCard";
import { Button } from "../ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { Spinner } from "../ui/spinner";
import { Switch } from "../ui/switch";
import { AddAgentDialog } from "./agents/AddAgentDialog";
import { AgentAccountDialog } from "./agents/AgentAccountDialog";
import { AgentMark } from "./agents/AgentMark";
import { headline, STATE_DOT } from "./agents/agentStatus";
import { startSignIn } from "./agents/startSignIn";
import { SignInTerminalDialog } from "./SignInTerminalDialog";
import { SettingsPageContainer, SettingsRow, SettingsSection } from "./settingsLayout";
import { reportSettingsError } from "./settingsErrors";

function versionLabel(agent: AgentRow): ReactNode {
  if (!agent.version) return null;
  return (
    <span className="tabular-nums">
      v{agent.version}
      {agent.updateAvailable && agent.latestVersion ? (
        <span className="text-blue-600 dark:text-blue-400"> → v{agent.latestVersion} available</span>
      ) : null}
    </span>
  );
}

const SOURCE_LABEL: Record<AgentRow["source"], string> = {
  bundled: "built in",
  path: "installed on this computer",
  binary: "from the ACP registry",
  npx: "from the ACP registry · npm",
  uvx: "from the ACP registry · uv",
  command: "your own command",
};

function AgentCard({
  agent,
  base,
  checking,
  onAddAccount,
}: {
  agent: AgentRow;
  /** The agent this one is an account of. */
  base?: AgentRow | undefined;
  checking: boolean;
  onAddAccount: (agent: AgentRow) => void;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const busy = pending !== null || agent.busy !== undefined;
  const isAccount = agent.account !== undefined;

  const run = async (label: string, action: () => Promise<unknown>, failure: string) => {
    setPending(label);
    try {
      await action();
    } catch (cause) {
      reportSettingsError(failure, cause);
    } finally {
      setPending(null);
    }
  };

  const signIn = (methodId: string) => run("Signing in…", () => startSignIn(agent, methodId), `Couldn't sign in to ${agent.name}`);

  const signedIn = agent.state === "ready";
  const showSignIn = agent.enabled && agent.authMethods.length > 0 && !signedIn;
  const showSignOut = agent.enabled && signedIn && agent.canLogout;

  return (
    <div className={cn("rounded-xl px-3 py-3 sm:px-4", isAccount && "ml-11 border-l border-border/50 py-2.5")} data-agent-id={agent.id}>
      <div className="flex items-start gap-3">
        <AgentMark id={agent.id} icon={agent.icon} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex min-h-5 items-center gap-2">
            <h3 className="truncate text-sm font-medium text-foreground">{agent.name}</h3>
            <span className="text-xs text-muted-foreground/80">{versionLabel(agent)}</span>
          </div>
          <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
            {busy ? (
              <Spinner className="size-3" />
            ) : (
              <span className={cn("size-1.5 shrink-0 rounded-full", STATE_DOT[agent.state])} />
            )}
            <span className="truncate">{pending ?? headline(agent, checking)}</span>
          </div>
          {agent.error && agent.state === "error" ? (
            <p className="line-clamp-3 text-xs break-words text-destructive/80">{agent.error}</p>
          ) : null}
          <p className="text-[11px] text-muted-foreground/80">{SOURCE_LABEL[agent.source]}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {canUpdate(agent) ? (
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => void run("Updating…", () => agentActions.update(agent.id), `Couldn't update ${agent.name}`)}
            >
              Update
            </Button>
          ) : null}
          {showSignIn ? (
            agent.authMethods.length === 1 ? (
              <Button size="xs" variant="outline" disabled={busy} onClick={() => void signIn(agent.authMethods[0]!.id)}>
                Sign in
              </Button>
            ) : (
              <Menu>
                <MenuTrigger render={<Button size="xs" variant="outline" disabled={busy} />}>
                  Sign in
                  <ChevronDownIcon className="size-3 opacity-60" />
                </MenuTrigger>
                <MenuPopup align="end" className="w-72">
                  {agent.authMethods.map((method) => (
                    <MenuItem key={method.id} onClick={() => void signIn(method.id)}>
                      <span className="flex min-w-0 flex-col">
                        <span className="text-sm">{method.name}</span>
                        {method.description ? (
                          <span className="text-xs text-muted-foreground">{method.description}</span>
                        ) : null}
                      </span>
                    </MenuItem>
                  ))}
                </MenuPopup>
              </Menu>
            )
          ) : null}
          <Menu>
            <MenuTrigger
              render={<Button size="xs" variant="ghost" aria-label={`More for ${agent.name}`} disabled={pending !== null} />}
            >
              <ChevronDownIcon className="size-3.5" />
            </MenuTrigger>
            <MenuPopup align="end" className="w-52">
              <MenuItem
                onClick={() => void run("Checking…", () => agentActions.refresh(agent.id), `Couldn't check ${agent.name}`)}
              >
                Check again
              </MenuItem>
              {showSignOut ? (
                <MenuItem
                  onClick={() => void run("Signing out…", () => agentActions.signOut(agent.id), `Couldn't sign out of ${agent.name}`)}
                >
                  Sign out
                </MenuItem>
              ) : null}
              {signedIn && agent.authMethods.length > 0 ? (
                <MenuItem onClick={() => void signIn(agent.authMethods[0]!.id)}>Switch account…</MenuItem>
              ) : null}
              {isAccount ? (
                <>
                  <MenuItem onClick={() => setEditing(true)}>Edit account…</MenuItem>
                  <MenuItem
                    onClick={() =>
                      void run("Removing…", () => agentActions.removeAccount(agent.id), `Couldn't remove ${agent.name}`)
                    }
                  >
                    Remove account{onMachine(currentMachineId())}
                  </MenuItem>
                </>
              ) : (
                <MenuItem onClick={() => onAddAccount(agent)}>Add account…</MenuItem>
              )}
              {!isAccount && agent.source !== "path" && (!agent.builtin || agent.source !== "bundled") ? (
                <MenuItem
                  onClick={() =>
                    void run(
                      "Removing…",
                      () => agentActions.uninstall(agent.id),
                      `Couldn't remove ${agent.name}`,
                    )
                  }
                >
                  {agent.builtin ? "Go back to the version oren ships" : `Remove ${agent.name}${onMachine(currentMachineId())}`}
                </MenuItem>
              ) : null}
            </MenuPopup>
          </Menu>
          <Switch
            aria-label={`Use ${agent.name}`}
            checked={agent.enabled}
            disabled={pending !== null}
            onCheckedChange={(checked) =>
              void run(
                checked ? "Turning on…" : "Turning off…",
                () => agentActions.setEnabled(agent.id, Boolean(checked)),
                `Couldn't change ${agent.name}`,
              )
            }
          />
        </div>
      </div>
      <PromptCards sessionId={agentPromptSession(agent.id)} className="mt-3 ml-11 flex flex-col gap-2" />
      {editing && base ? <AgentAccountDialog account={agent} agent={base} onClose={() => setEditing(false)} /> : null}
    </div>
  );
}

/** Updates every agent that has a newer version, one download at a time; one that fails doesn't stop the rest. */
function UpdateAllButton({ agents }: { agents: readonly AgentRow[] }) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const outdated = outdatedAgents(agents);
  // One on its own has its Update button right there.
  if (!progress && outdated.length < 2) return null;

  const updateAll = async () => {
    for (const [done, agent] of outdated.entries()) {
      setProgress({ done, total: outdated.length });
      await agentActions.update(agent.id).catch((cause: unknown) => reportSettingsError(`Couldn't update ${agent.name}`, cause));
    }
    setProgress(null);
  };

  return (
    <Button size="xs" variant="outline" disabled={progress !== null} onClick={() => void updateAll()}>
      {progress ? <Spinner className="size-3" /> : null}
      {progress ? `Updating ${progress.done + 1} of ${progress.total}…` : `Update all (${outdated.length})`}
    </Button>
  );
}

export function AgentSettingsPanel() {
  const { settings, set } = useAgentSettings();
  const { agents, checking, reload } = useAgents();
  const [adding, setAdding] = useState<{ readonly accountOf?: AgentRow } | null>(null);
  const addAccount = (accountOf: AgentRow) => setAdding({ accountOf });

  return (
    <SettingsPageContainer>
      <SettingsSection
        id="agents"
        title="Agents"
        headerAction={
          <div className="flex items-center gap-1.5">
            <UpdateAllButton agents={agents ?? []} />
            <Button size="xs" variant="ghost" disabled={checking} onClick={() => void reload(true)}>
              {checking ? <Spinner className="size-3" /> : <RefreshCwIcon className="size-3.5" />}
              Check all
            </Button>
            <Button size="xs" variant="outline" disabled={agents === null} onClick={() => setAdding({})}>
              <PlusIcon className="size-3.5" />
              Add agent
            </Button>
          </div>
        }
      >
        {agents === null ? (
          <div className="flex items-center gap-2 px-3 py-3 text-sm text-muted-foreground sm:px-4">
            <Spinner className="size-3.5" /> Loading agents…
          </div>
        ) : (
          agents
            .filter((agent) => agent.account === undefined)
            .flatMap((agent) => [
              <AgentCard key={agent.id} agent={agent} checking={checking} onAddAccount={addAccount} />,
              ...agents
                .filter((account) => account.account?.agentId === agent.id)
                .map((account) => (
                  <AgentCard key={account.id} agent={account} base={agent} checking={checking} onAddAccount={addAccount} />
                )),
            ])
        )}
      </SettingsSection>

      <SettingsSection id="compaction" title="Compaction">
        {settings.map((setting) => (
          <SettingsRow
            control={
              <Switch
                aria-label={setting.label}
                checked={setting.value}
                onCheckedChange={(checked) => void set(setting.key, Boolean(checked))}
              />
            }
            description={setting.description}
            key={setting.key}
            title={setting.label}
          />
        ))}
      </SettingsSection>
      {adding && agents ? (
        <AddAgentDialog accountOf={adding.accountOf} agents={agents} checking={checking} onClose={() => setAdding(null)} />
      ) : null}
      <SignInTerminalDialog />
    </SettingsPageContainer>
  );
}
