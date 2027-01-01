import { expect, it } from "vitest";

import { acceleratorOf, shownAccelerator } from "./accelerator";

const press = (code: string, ...held: ("altKey" | "ctrlKey" | "metaKey" | "shiftKey")[]) =>
  acceleratorOf({ code, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...Object.fromEntries(held.map((key) => [key, true])) });

it("reads a shortcut by the keys' places, as ⌥ changes what they type", () => {
  expect(press("Space", "altKey", "shiftKey")).toBe("Alt+Shift+Space");
  expect(press("KeyJ", "metaKey", "ctrlKey")).toBe("Control+Super+J");
  expect(press("Digit3", "altKey")).toBe("Alt+3");
});

it("takes no key that somebody types with", () => {
  expect(press("KeyJ")).toBeNull();
  expect(press("KeyJ", "shiftKey")).toBeNull();
  expect(press("AltLeft", "altKey")).toBeNull();
});

it("shows it the way each system does", () => {
  expect(shownAccelerator("Alt+Shift+Space", "darwin")).toBe("⌥⇧ Space");
  expect(shownAccelerator("Control+Alt+Space", "win32")).toBe("Ctrl + Alt + Space");
});
