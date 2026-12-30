/** What is drawn from the machine oren is on: a page, or a part of one. */
import { WifiOffIcon } from "lucide-react";
import { Fragment, type ReactNode, useRef } from "react";

import { useCurrentMachineId, usePickedMachine } from "../../loop/currentMachine";
import { useMachine, useMachinesStatus, type Machine } from "../../loop/machines";
import { useMachineTrouble, type MachineTrouble } from "../../loop/machineTrouble";
import { loopMachines } from "../../loop/transport";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "../ui/empty";
import { Spinner } from "../ui/spinner";
import { MachineFixButton } from "./MachineFixButton";

/** Starts over on another machine, so nothing of the last one is left showing. */
export function PerMachine({ children }: { children: ReactNode }) {
  return <Fragment key={useCurrentMachineId()}>{children}</Fragment>;
}

/** False for the moment after a start in which it isn't known which machine was picked. */
function useMachineKnown(): boolean {
  const picked = usePickedMachine();
  const status = useMachinesStatus();
  return picked === null || status !== null || loopMachines() === null;
}

/** `PerMachine`, for what needs the machine to answer: says so while it can't be reached. */
export function MachineView({ children }: { children: ReactNode }) {
  const known = useMachineKnown();
  const machine = useMachine(useCurrentMachineId());
  if (!known) return null;
  return (
    <PerMachine>
      {machine ? <OtherMachineView machine={machine}>{children}</OtherMachineView> : children}
    </PerMachine>
  );
}

function OtherMachineView({ machine, children }: { machine: Machine; children: ReactNode }) {
  const online = machine.state === "online";
  const trouble = useMachineTrouble(machine);
  const wasOnline = useRef(online);
  if (online) wasOnline.current = true;
  if (!wasOnline.current) return <Unreachable machine={machine} trouble={trouble} />;
  // A dropped connection may be back in a second: what is being typed here stays.
  return (
    <>
      {trouble ? (
        <p className="flex shrink-0 items-center justify-center gap-1.5 border-border/60 border-b bg-muted/40 px-4 py-1.5 text-muted-foreground text-xs" role="status">
          <WifiOffIcon aria-hidden className="size-3.5" />
          {trouble.title}. Changes can't be made until {machine.name} is back.
          <MachineFixButton cause={trouble.cause} machine={machine} />
        </p>
      ) : null}
      {children}
    </>
  );
}

/** `trouble` is null for the first moments, in which it is most likely just connecting. */
function Unreachable({ machine, trouble }: { machine: Machine; trouble: MachineTrouble | null }) {
  if (!trouble || trouble.cause === "connecting") {
    return (
      <p className="flex flex-1 items-center justify-center gap-2 text-muted-foreground text-sm" role="status">
        <Spinner className="size-3.5" />
        Connecting to {machine.name}
      </p>
    );
  }
  return (
    <Empty className="flex-1" role="status">
      <EmptyHeader>
        <WifiOffIcon aria-hidden className="mb-3 size-6 text-muted-foreground" />
        <EmptyTitle className="text-base text-foreground">{trouble.title}</EmptyTitle>
        <EmptyDescription className="mt-1 text-muted-foreground text-sm">{trouble.help}</EmptyDescription>
      </EmptyHeader>
      <MachineFixButton cause={trouble.cause} machine={machine} />
    </Empty>
  );
}
