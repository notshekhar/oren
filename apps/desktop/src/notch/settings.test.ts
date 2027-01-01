import { expect, test } from "bun:test";

import { NotchSettingsStore } from "./settings.js";

/** Off until somebody turns it on, where it has not been tried. */
const isMac = process.platform === "darwin";

test("keeps what it knows, of the right kind, and tells of it", () => {
  const kept = new Map<string, unknown>();
  const store = new NotchSettingsStore({ get: <T>(key: string) => kept.get(key) as T | undefined, set: (key, value) => void kept.set(key, value) });
  let told = 0;
  store.onChange = () => (told += 1);
  expect(store.current).toMatchObject({ on: isMac, cards: true, stays: false });
  store.save({ cards: false, shortcut: "", on: "no", other: 1 } as never);
  expect(store.current).toMatchObject({ on: isMac, cards: false, shortcut: "" });
  expect([...kept.keys()].toSorted()).toEqual(["notch.cards", "notch.shortcut"]);
  store.appSettings.find(({ key }) => key === "notch.cards")?.set(true);
  expect(store.current.cards).toBe(true);
  expect(told).toBe(2);
});
