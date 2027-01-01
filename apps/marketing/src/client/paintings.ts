/** Which painting is painted when. */
import { PAINTINGS, type PaintingName } from "../paint/paintings";
import type { Wanted } from "../paint/wanted";
import { Painter, type Timing } from "./Painter";
import { whenSeen } from "./seen";

const USUAL: Timing = { delay: 0, takes: 1100 };

/** The parts of the fork follow each other. */
function timingOf(part: string): Timing {
  if (part === "ring") return { delay: 0, takes: 1500 };
  if (part === "in") return { delay: 0, takes: 550 };
  if (part.startsWith("out-")) return { delay: 480, takes: 650 };
  if (part.startsWith("back-")) return { delay: 0, takes: 550 };
  if (part.startsWith("read-")) return { delay: 0, takes: 700 };
  return part === "join" ? { delay: 480, takes: 600 } : USUAL;
}

function painterFor(name: PaintingName): Painter | null {
  const place = document.querySelector<HTMLElement>(`[data-painting="${name}"]`);
  return place && new Painter(place, PAINTINGS[name], timingOf);
}

/**
 * Paints once `stage` has come into view, and from then on whatever it is told.
 * A stage can be several elements, one for each layout: a hidden one never comes into view.
 */
export function paintIn(stage: string, names: readonly PaintingName[], first: Wanted): (wanted: Wanted) => void {
  const painters = names.map(painterFor);
  let wanted = first;
  let isSeen = false;
  const paint = () => painters.forEach((painter) => painter?.show(wanted));
  document.querySelectorAll(stage).forEach((element) =>
    whenSeen(element, () => {
      isSeen = true;
      paint();
    }),
  );
  return (next) => {
    wanted = next;
    if (isSeen) paint();
  };
}
