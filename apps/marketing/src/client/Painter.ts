/** Paints one painting on a canvas, a pixel of canvas for each pixel of paint, and lets the pointer push it about. */
import { type Dab, type Painting, TONES, WET } from "../paint/brush";
import type { Wanted } from "../paint/wanted";
import { prefersStill } from "./seen";

/** Paint moves in steps, like everything else made of pixels. */
const STEP_MS = 42;
/** The part of the way behind the brush that is still wet. */
const WET_PART = 0.035;
const REACH = 2.6;
const PUSHED_STEPS = 9;

export interface Timing {
  readonly delay: number;
  readonly takes: number;
}

interface Push {
  readonly dx: number;
  readonly dy: number;
  readonly until: number;
}

interface Begun extends Timing {
  readonly version: number;
  readonly at: number;
}

export class Painter {
  readonly #painting: Painting;
  readonly #timingOf: (part: string) => Timing;
  readonly #canvas = document.createElement("canvas");
  readonly #context = this.#canvas.getContext("2d");
  readonly #pushes = new Map<Dab, Push>();
  readonly #begun = new Map<string, Begun>();
  #step = 0;
  #timer = 0;

  constructor(place: HTMLElement, painting: Painting, timingOf: (part: string) => Timing) {
    this.#painting = painting;
    this.#timingOf = timingOf;
    this.#canvas.width = painting.width;
    this.#canvas.height = painting.height;
    place.append(this.#canvas);
    window.addEventListener("pointermove", (event) => this.#onPointer(event), { passive: true });
  }

  /** Paints the parts that are new, and takes away those no longer wanted. */
  show(wanted: Wanted): void {
    for (const part of [...this.#begun.keys()]) if (!(part in wanted)) this.#begun.delete(part);
    for (const [part, version] of Object.entries(wanted)) {
      if (this.#begun.get(part)?.version !== version) this.#begun.set(part, { ...this.#timingOf(part), version, at: performance.now() });
    }
    this.#run();
  }

  /** 0 to 1 while a part is being painted. Past that it dries. */
  #progressOf(part: string): number {
    const begun = this.#begun.get(part);
    if (!begun) return -1;
    return prefersStill() ? 2 : (performance.now() - begun.at - begun.delay) / begun.takes;
  }

  get #isPainting(): boolean {
    return [...this.#begun.keys()].some((part) => this.#progressOf(part) <= 1 + WET_PART);
  }

  #run(): void {
    window.clearTimeout(this.#timer);
    this.#draw();
    if (this.#isPainting || this.#pushes.size > 0) this.#timer = window.setTimeout(() => this.#run(), STEP_MS);
  }

  #draw(): void {
    const context = this.#context;
    if (!context) return;
    const progress = new Map([...this.#begun.keys()].map((part) => [part, this.#progressOf(part)]));
    this.#step += 1;
    context.clearRect(0, 0, this.#painting.width, this.#painting.height);
    for (const dab of this.#painting.dabs) {
      const since = (progress.get(dab.part) ?? -1) - dab.at;
      if (since < 0) continue;
      const push = this.#pushOf(dab);
      context.fillStyle = TONES[since < WET_PART ? WET : dab.tone];
      context.fillRect(dab.x + (push?.dx ?? 0), dab.y + (push?.dy ?? 0), 1, 1);
    }
  }

  #pushOf(dab: Dab): Push | undefined {
    const push = this.#pushes.get(dab);
    if (!push || push.until > this.#step) return push;
    this.#pushes.delete(dab);
    return undefined;
  }

  #onPointer({ pointerType, clientX, clientY, movementX, movementY }: PointerEvent): void {
    if (pointerType !== "mouse" || (movementX === 0 && movementY === 0) || prefersStill() || this.#isPainting) return;
    const box = this.#canvas.getBoundingClientRect();
    const [x, y] = [((clientX - box.left) / box.width) * this.#painting.width, ((clientY - box.top) / box.height) * this.#painting.height];
    const isNear = x > -REACH && y > -REACH && x < this.#painting.width + REACH && y < this.#painting.height + REACH;
    if (!isNear) return;
    const [dx, dy] = Math.abs(movementX) > Math.abs(movementY) ? [Math.sign(movementX), 0] : [0, Math.sign(movementY)];
    this.#push(x, y, dx, dy);
    this.#run();
  }

  /** The pixels under the pointer go one place along with it, the middle ones staying longest. */
  #push(x: number, y: number, dx: number, dy: number): void {
    for (const dab of this.#painting.dabs) {
      const distance = Math.hypot(dab.x + 0.5 - x, dab.y + 0.5 - y);
      if (distance < REACH) this.#pushes.set(dab, { dx, dy, until: this.#step + Math.round(PUSHED_STEPS * (1.4 - distance / REACH)) });
    }
  }
}
