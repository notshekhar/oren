/** What a thread says while the machine it runs on can't be reached. */
import type { EnvironmentConnectionPresentation } from "@loop/runtime/connection";
import { WifiOffIcon } from "lucide-react";

import type { Machine } from "../../loop/machines";
import type { MachineTrouble } from "../../loop/machineTrouble";
import type { ComposerBannerStackItem } from "../chat/ComposerBannerStack";
import { Spinner } from "../ui/spinner";
import { MachineFixButton } from "./MachineFixButton";

const PHASES = {
  connecting: "connecting",
  offline: "offline",
  refused: "error",
  outdated: "error",
} as const satisfies Record<Exclude<Machine["state"], "online">, EnvironmentConnectionPresentation["phase"]>;

/**
 * A machine's environment always reads as connected, as its saved copies
 * answer for it; this is whether the machine itself does. Null while it does.
 */
export function machineConnection(machine: Machine | null): EnvironmentConnectionPresentation | null {
  if (!machine || machine.state === "online") return null;
  return { phase: PHASES[machine.state], error: null, traceId: null };
}

export function machineBannerItem(machine: Machine, { cause, title, help }: MachineTrouble): ComposerBannerStackItem {
  return {
    id: `machine-offline:${machine.id}`,
    variant: "default",
    icon: cause === "connecting" ? <Spinner /> : <WifiOffIcon />,
    title,
    description: `${help} You can still read here.`,
    actions: <MachineFixButton cause={cause} machine={machine} />,
  };
}
