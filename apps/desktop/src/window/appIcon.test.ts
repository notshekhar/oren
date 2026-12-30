import { expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { AppIcon } from "./appIcon.js";

function fixture() {
  const folder = mkdtempSync(join(tmpdir(), "oren-icons-"));
  writeFileSync(join(folder, "o-cat.png"), "");
  const kept = new Map<string, unknown>();
  const settings = { get: <T>(key: string) => kept.get(key) as T | undefined, set: (key: string, value: unknown) => void kept.set(key, value) };
  const shown: (string | null)[] = [];
  const open = () => new AppIcon({ folder, settings, show: (path) => shown.push(path) });
  return { cat: join(folder, "o-cat.png"), shown, open };
}

test("a picked icon is worn at once, again on the next start, and until oren's own is picked", () => {
  const { cat, shown, open } = fixture();
  open().set("o-cat");
  const next = open();
  next.start();
  next.set("o-cat");
  expect(shown).toEqual([cat, cat]);
  next.set(null);
  open().start();
  expect(shown).toEqual([cat, cat, null]);
});

test("a name that is not one of the pictures is oren's own icon", () => {
  const { shown, open } = fixture();
  const icon = open();
  icon.set("../o-cat");
  icon.set("gone");
  expect(shown).toEqual([]);
  expect(icon.path).toBeNull();
});
