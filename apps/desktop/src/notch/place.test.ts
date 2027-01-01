import { describe, expect, test } from "bun:test";

import { boundsFor, placeOn } from "./place.js";

const screenAt = (id: number, x: number, width: number, height: number, menuBar: number) => ({
  id,
  bounds: { x, y: 0, width, height },
  workArea: { x, y: menuBar, width, height: height - menuBar },
});
const laptop = screenAt(1, 0, 1512, 982, 38);
const monitor = screenAt(2, 1512, 2560, 1440, 24);
const notch = { displayId: 1, width: 200, height: 38 };

describe("where the notch is", () => {
  test("around the Mac's own, though another screen is the main one", () => {
    const placed = placeOn([monitor, laptop], monitor, [notch], "darwin", { stays: false });
    expect(placed.place).toEqual({ kind: "notch", notchWidth: 200, height: 38, stays: true });
    expect(boundsFor(placed, { width: 430, height: 300 })).toEqual({ x: 541, y: 0, width: 430, height: 300 });
  });

  test("in the menu bar with the lid closed", () => {
    const placed = placeOn([monitor], monitor, [], "darwin", { stays: false });
    expect(placed.place).toEqual({ kind: "bar", notchWidth: 0, height: 24, stays: true });
    expect(boundsFor(placed, { width: 44, height: 24 })).toEqual({ x: 2770, y: 0, width: 44, height: 24 });
  });

  test("a pill below the top edge elsewhere, there only for news unless it is wanted always", () => {
    const placed = placeOn([screenAt(3, 0, 1920, 1080, 0)], screenAt(3, 0, 1920, 1080, 0), [], "win32", { stays: false });
    expect(placed.place).toMatchObject({ kind: "pill", stays: false });
    expect(boundsFor(placed, { width: 430, height: 5000 })).toEqual({ x: 745, y: 10, width: 430, height: 1070 });
  });
});
