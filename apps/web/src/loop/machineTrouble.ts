/** Why another machine can't be used right now, in words, and what would bring it back. */
import { useDeadlinePassed } from "../hooks/useDeadlinePassed";
import { machineDownSince, useMachinesStatus, type Machine, type TailscaleState } from "./machines";

export type TroubleCause = "tailscale-off" | "sign-in" | "tailscale-failed" | "connecting" | "offline" | "refused" | "outdated";

export interface MachineTrouble {
  readonly cause: TroubleCause;
  readonly title: string;
  /** What ends it. */
  readonly help: string;
}

/** A dropped connection, or one still being made at the start, is mostly back before this: not worth a word. */
const QUIET_MS = 5_000;
/** What can be over by itself in a moment; the rest waits for the person. */
const MAY_PASS: ReadonlySet<TroubleCause> = new Set(["connecting", "offline", "tailscale-failed"]);

function causeOf({ state }: Machine, tailscale: TailscaleState["state"]): TroubleCause | null {
  if (state === "online") return null;
  // Every machine is reached through Tailscale, so without it they all read as offline.
  switch (tailscale) {
    case "off":
      return "tailscale-off";
    case "needs-login":
      return "sign-in";
    case "failed":
      return "tailscale-failed";
    case "starting":
      return "connecting";
    case "running":
      return state;
  }
}

function wordsFor(cause: TroubleCause, name: string): Omit<MachineTrouble, "cause"> {
  switch (cause) {
    case "tailscale-off":
      return { title: "Tailscale is off on this computer", help: `Turn it on to reach ${name}.` };
    case "sign-in":
      return { title: "Tailscale needs you to sign in", help: `Then ${name} connects by itself.` };
    case "tailscale-failed":
      return { title: "Tailscale couldn't start", help: `It's what connects this computer to ${name}.` };
    case "connecting":
      return { title: `Connecting to ${name}`, help: "This can take a few seconds." };
    case "offline":
      return { title: `${name} is offline`, help: "It connects by itself once it's awake with oren open." };
    case "refused":
      return { title: `${name} no longer lets this computer in`, help: "Pair the two again to carry on." };
    case "outdated":
      return { title: `${name} runs another version of oren`, help: "Update oren on both computers." };
  }
}

/** Null while the machine is online. */
export function machineTrouble(machine: Machine, tailscale: TailscaleState["state"]): MachineTrouble | null {
  const cause = causeOf(machine, tailscale);
  return cause && { cause, ...wordsFor(cause, machine.name) };
}

/** When to speak of it (epoch ms); null for at once. */
export function troubleShownAt({ cause }: MachineTrouble, downSince: number | null): number | null {
  return MAY_PASS.has(cause) && downSince !== null ? downSince + QUIET_MS : null;
}

/** The machine's trouble once it is worth showing. */
export function useMachineTrouble(machine: Machine | null): MachineTrouble | null {
  const tailscale = useMachinesStatus()?.tailscale.state;
  const trouble = machine && tailscale ? machineTrouble(machine, tailscale) : null;
  const shownAt = machine && trouble ? troubleShownAt(trouble, machineDownSince(machine.id)) : null;
  const waited = useDeadlinePassed(shownAt);
  return shownAt === null || waited ? trouble : null;
}
