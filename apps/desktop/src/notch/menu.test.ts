import { expect, mock, test } from "bun:test";

mock.module("electron", () => ({ BrowserWindow: class {}, screen: {} }));
const { boundsUnder } = await import("./menu.js");

const screen = { x: 0, y: 32, width: 1512, height: 950 };

test("hangs under the middle of its icon, and stays on the screen beside its edge", () => {
  expect(boundsUnder({ x: 1000, y: 0, width: 40, height: 32 }, screen, 200.4)).toEqual({ x: 805, y: 38, width: 430, height: 201 });
  expect(boundsUnder({ x: 1480, y: 0, width: 30, height: 32 }, screen, 200).x).toBe(1076);
});
