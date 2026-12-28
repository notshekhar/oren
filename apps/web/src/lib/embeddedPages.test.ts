import { describe, expect, it } from "vitest";

import { guardEmbeddedPages } from "./embeddedPages";

function setUp() {
  let closed = false;
  let focused = true;
  const root = Object.assign(new EventTarget(), {
    setAttribute: () => void (closed = true),
    removeAttribute: () => void (closed = false),
  });
  const view = new EventTarget();
  guardEmbeddedPages({ documentElement: root as unknown as HTMLElement, hasFocus: () => focused }, view);
  return {
    isClosed: () => closed,
    leave: () => root.dispatchEvent(new Event("mouseleave")),
    send: (type: string) => view.dispatchEvent(new Event(type)),
    focus: (on: boolean) => void (focused = on),
  };
}

describe("embedded pages", () => {
  it("are closed to a drag that starts outside the window, and open to the pointer", () => {
    const page = setUp();
    expect(page.isClosed()).toBe(true);
    page.send("pointermove");
    expect(page.isClosed()).toBe(false);
    page.leave();
    expect(page.isClosed()).toBe(true);
    page.send("dragenter");
    expect(page.isClosed()).toBe(true);
    page.send("wheel");
    expect(page.isClosed()).toBe(false);
  });

  it("close when another app comes to the front, not when one of them is clicked", () => {
    const page = setUp();
    page.send("pointermove");
    page.send("blur");
    expect(page.isClosed()).toBe(false);
    page.focus(false);
    page.send("blur");
    expect(page.isClosed()).toBe(true);
  });
});
