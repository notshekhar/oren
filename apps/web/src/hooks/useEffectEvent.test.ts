import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const source = join(import.meta.dirname, "..");

it("is never taken from React, whose own keeps calling the first function inside memo", () => {
  const files = readdirSync(source, { recursive: true, encoding: "utf8" }).filter((path) => /\.tsx?$/.test(path));
  const fromReact = files.filter((path) => /import \{[^}]*\buseEffectEvent\b[^}]*\} from "react"/.test(readFileSync(join(source, path), "utf8")));
  expect(fromReact).toEqual([]);
});
