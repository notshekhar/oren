/**
 * One slow clock for the loops that say an agent is at work: the breathing
 * block, the light on a label, a running tool's ring, the sidebar's dots.
 *
 * Left to CSS each has the whole window drawn on every frame of the screen, 60
 * or 120 a second for as long as the agent works, and `steps()` doesn't help:
 * Chromium still asks for each frame to find that nothing moved. MEASURED
 * 2026-12-31 with a tool running: graphics 14.8% of a core with them, 2.4%
 * without. So they stand paused, and all move together on this clock. What
 * each looks like stays in index.css.
 */

/** Ten a second reads as moving for things this small. */
const STEP_MS = 100;

/** The `@keyframes` that can go on for as long as an agent works. */
const LOOPS: ReadonlySet<string> = new Set([
  "loop-gen-shimmer",
  "loop-running-ring",
  "oren-breath",
  "pulse",
  "sidebar-working-text",
  "status-ping",
  "status-pulse",
]);

const isLoop = (animation: Animation): boolean =>
  LOOPS.has((animation as Partial<CSSAnimation>).animationName ?? "");

const moving = new Set<Element>();
let timer: ReturnType<typeof setInterval> | undefined;

/** All are read before any is moved: a read after a move has the browser work out the page's styles again. */
function step(): void {
  const loops = [...moving].flatMap((element) => {
    const found = element.getAnimations().filter(isLoop);
    // Gone from the page, or its class changed. It is heard of again if it starts again.
    if (found.length === 0) moving.delete(element);
    return found.map((loop) => ({ loop, isPaused: loop.playState === "paused" }));
  });
  const now = performance.now();
  for (const { loop, isPaused } of loops) {
    if (!isPaused) loop.pause();
    loop.currentTime = now;
  }
  wind();
}

/** Runs only while there is something to move and somebody can see it. */
function wind(): void {
  const isNeeded = moving.size > 0 && document.visibilityState === "visible";
  if (isNeeded === (timer !== undefined)) return;
  clearInterval(timer);
  timer = isNeeded ? setInterval(step, STEP_MS) : undefined;
}

/** Takes every such loop in the page onto the clock as it starts. Called at boot. */
export function installSteppedMotion(): void {
  document.addEventListener("animationstart", ({ animationName, target }) => {
    if (!LOOPS.has(animationName) || !(target instanceof Element)) return;
    moving.add(target);
    wind();
  });
  document.addEventListener("visibilitychange", wind);
}
