import { useNavigate } from "@tanstack/react-router";

import { machineActions, type Machine } from "../../loop/machines";
import type { TroubleCause } from "../../loop/machineTrouble";
import { reportSettingsError } from "../settings/settingsErrors";
import { Button } from "../ui/button";

/** What the person can do about a machine that can't be used; nothing while it is being connected to. */
export function MachineFixButton({ machine, cause }: { machine: Machine; cause: TroubleCause }) {
  const navigate = useNavigate();
  const attempt = (failure: string, action: () => Promise<unknown>) => () =>
    void action().catch((error: unknown) => reportSettingsError(failure, error));
  const openSettings = () => void navigate({ to: "/settings/machines" });
  const reconnect = attempt(`Couldn't reconnect to ${machine.name}`, () => machineActions.reconnect(machine.id));

  switch (cause) {
    case "connecting":
      return null;
    case "tailscale-off":
      return <Fix label="Turn on" onClick={attempt("Couldn't turn Tailscale on", () => machineActions.setTailscale(true))} />;
    // Both are finished in Settings: the sign-in link, and the field the code is typed into.
    case "sign-in":
      return <Fix label="Sign in" onClick={openSettings} />;
    case "refused":
      return <Fix label="Pair again" onClick={openSettings} />;
    case "tailscale-failed":
    case "offline":
    case "outdated":
      return <Fix label="Try now" onClick={reconnect} />;
  }
}

function Fix({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button onClick={onClick} size="xs" variant="outline">
      {label}
    </Button>
  );
}
