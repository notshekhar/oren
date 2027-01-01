import type { PaintingName } from "../paint/paintings";
import { betweenPaint, forkPaint, gatherPaint, limitPaint, threadPaint, type Wanted, wholeRing } from "../paint/wanted";
import { cupsDemo } from "../shots/cups";
import type { Demo } from "../shots/demo";
import { heroDemo } from "../shots/hero";
import { limitDemo } from "../shots/limit";
import { listDemo } from "../shots/list";
import { machinesDemo } from "../shots/machines";
import { pageDemo } from "../shots/page";
import { readingDemo } from "../shots/reading";
import { splittingDemo } from "../shots/splitting";
import { wireCopyButtons } from "./copy";
import { offerDownload } from "./download";
import { paintIn } from "./paintings";
import { runDemo } from "./runDemo";

/** A demo with a painting around it that shows how far it is. */
function runPaintedDemo<State>(demo: Demo<State>, names: readonly PaintingName[], paintFor: (state: State) => Wanted): void {
  const paint = paintIn(`[data-demo="${demo.name}"] [data-stage]`, names, paintFor(demo.initial));
  runDemo(demo, (state) => paint(paintFor(state)));
}

paintIn(".hero", ["ring"], wholeRing);
paintIn(".install", ["logo"], wholeRing);
wireCopyButtons();
void offerDownload();
runDemo(heroDemo);
runPaintedDemo(limitDemo, ["limit-across", "limit-down"], limitPaint);
runPaintedDemo(readingDemo, ["gather-across", "gather-down", "started-across", "started-down"], gatherPaint);
runPaintedDemo(splittingDemo, ["fork-across", "fork-down"], forkPaint);
runPaintedDemo(listDemo, ["thread-across", "thread-below"], threadPaint);
runDemo(cupsDemo);
runDemo(pageDemo);
runPaintedDemo(machinesDemo, ["between-across", "between-down"], betweenPaint);
