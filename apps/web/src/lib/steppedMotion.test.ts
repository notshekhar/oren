import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { installSteppedMotion } from "./steppedMotion";

/** An animation as the browser has it, counting how often it is moved. */
class FakeAnimation {
  playState = "running";
  moves = 0;
  constructor(readonly animationName: string) {}
  pause() {
    this.playState = "paused";
  }
  set currentTime(_time: number) {
    this.moves += 1;
  }
}

class FakeElement extends EventTarget {
  constructor(public animations: FakeAnimation[]) {
    super();
  }
  getAnimations() {
    return this.animations;
  }
}

const begun: FakeElement[] = [];
let page: EventTarget & { visibilityState: string };

beforeEach(() => {
  vi.useFakeTimers();
  page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  vi.stubGlobal("document", page);
  vi.stubGlobal("Element", FakeElement);
  installSteppedMotion();
});
afterEach(() => {
  // Everything on the page is gone, so the module's clock stops before its timers do.
  for (const element of begun.splice(0)) element.animations = [];
  page.dispatchEvent(new Event("visibilitychange"));
  vi.advanceTimersByTime(100);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Puts an element on the page, as the browser announces it. */
function begin(...names: string[]) {
  const element = new FakeElement(names.map((name) => new FakeAnimation(name)));
  begun.push(element);
  for (const animationName of names) {
    const event = Object.assign(new Event("animationstart"), { animationName });
    Object.defineProperty(event, "target", { value: element });
    page.dispatchEvent(event);
  }
  return element;
}

it("moves a loop ten times a second, and leaves every other animation to the browser", () => {
  const { animations } = begin("loop-gen-verb-in", "loop-gen-shimmer");
  vi.advanceTimersByTime(1_000);
  const [entrance, loop] = animations;
  expect([loop!.playState, loop!.moves]).toEqual(["paused", 10]);
  expect([entrance!.playState, entrance!.moves]).toEqual(["running", 0]);
});

it("stands still in a hidden window", () => {
  const [loop] = begin("oren-breath").animations;
  const show = (visibilityState: string) => {
    page.visibilityState = visibilityState;
    page.dispatchEvent(new Event("visibilitychange"));
  };
  show("hidden");
  vi.advanceTimersByTime(1_000);
  expect(loop!.moves).toBe(0);
  show("visible");
  vi.advanceTimersByTime(1_000);
  expect(loop!.moves).toBe(10);
});

it("runs no timer once nothing is moving", () => {
  const element = begin("status-pulse");
  vi.advanceTimersByTime(1_000);
  element.animations = [];
  vi.advanceTimersByTime(100);
  expect(vi.getTimerCount()).toBe(0);
});
