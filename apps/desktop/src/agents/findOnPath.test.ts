import { expect, test } from "bun:test";
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { findOnPath } from "./findOnPath.js";

test("on Windows npm is its .cmd, not the Unix script beside it", () => {
  const dir = mkdtempSync(join(tmpdir(), "oren-path-"));
  for (const file of ["npm", "npm.cmd"]) {
    writeFileSync(join(dir, file), "");
    chmodSync(join(dir, file), 0o755);
  }
  expect(findOnPath("npm", dir, "win32")).toBe(join(dir, "npm.cmd"));
  expect(findOnPath("npm", dir, "darwin")).toBe(join(dir, "npm"));
  expect(findOnPath("node", dir, "win32")).toBeUndefined();
});
