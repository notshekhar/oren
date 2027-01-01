/** One picker, three computers: the whole window becomes the one you pick. */
import { html } from "../html";
import type { Demo } from "./demo";
import farAlbum from "./far.json";
import album from "./machines.json";
import { type Press, shot } from "./shot";

type MachineId = "here" | "linux" | "attic";

export interface MachinesState {
  readonly at: MachineId;
  readonly isPicking: boolean;
}

const MACHINES: Readonly<Record<MachineId, readonly [name: string, shows: string]>> = {
  here: ["This machine", "this computer's own threads"],
  linux: ["linux-box", "the other computer's threads, and the one that is running there"],
  attic: ["attic-pi", "the threads of a computer that is off"],
};
const ids = Object.keys(MACHINES) as readonly MachineId[];

function picture({ at, isPicking }: MachinesState): string {
  const picks = ids.map((id): [string, Press] => [id, { label: MACHINES[id][0], does: `machine:${id}`, isPressed: id === at }]);
  return shot({
    section: "machines", album, name: isPicking ? `${at}-open` : at,
    alt: `oren showing ${MACHINES[at][1]}.${isPicking ? " Its picker is open, with This machine, linux-box and attic-pi." : ""}`,
    presses: { picker: { label: `Machine: ${MACHINES[at][0]}`, does: "picker" }, ...(isPicking && Object.fromEntries(picks)) },
  });
}

/** At the other end of the paint: that computer's own screen, if it is on. */
const farEnd = ({ at }: MachinesState): string =>
  at === "attic"
    ? html`<p class="far-name" data-key="off"><b>attic-pi</b> is off. You can still read what you opened there before.</p>`
    : html`<div class="shot" data-key="far">${shot({ section: "far", album: farAlbum, name: "soak", alt: "The other computer's own oren: Codex is boiling a kettle a thousand times." })}</div>
      <p class="far-name" data-key="on"><b>linux-box</b>, two rooms away</p>`;

export const machinesDemo: Demo<MachinesState> = {
  name: "machines",
  initial: { at: "linux", isPicking: true },
  view: (state) => ({ shot: picture(state), side: farEnd(state) }),
  act(running, action, value) {
    if (action === "picker") running.set({ isPicking: !running.state.isPicking });
    if (action === "machine") running.set({ at: value as MachineId, isPicking: false });
  },
};
