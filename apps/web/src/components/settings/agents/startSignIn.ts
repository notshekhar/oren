import { type AgentRow, agentActions } from "../../../loop/agents";
import { currentMachineId } from "../../../loop/currentMachine";
import { openSignInTerminal } from "../../../loop/signInTerminal";
import { stackedThreadToast, toastManager } from "../../ui/toast";

/**
 * Starts a sign-in and, for one that runs in a terminal, opens it or says
 * where to finish it. Answers whether the agent finished it by itself, or it
 * goes on in Terminal or in a terminal of oren's own, which takes the window over.
 */
export async function startSignIn(agent: AgentRow, methodId: string): Promise<"finished" | "in Terminal" | "in oren"> {
  const { terminal, script, cwd } = await agentActions.signIn(agent.id, methodId);
  if (!terminal) return "finished";
  if (script && cwd) {
    await openSignInTerminal(agent, { script, cwd });
    return "in oren";
  }
  const elsewhere = currentMachineId() !== null;
  toastManager.add(
    stackedThreadToast({
      type: "info",
      title: `Finish signing in to ${agent.name} in Terminal${elsewhere ? " on that machine" : ""}`,
      description: elsewhere ? "Then choose Check again here." : "oren checks again when you come back.",
    }),
  );
  return "in Terminal";
}
