import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { stageNodePty } from "./nodePty.js";
import { resolvePackage } from "./stage.js";
import { parseTarget, RELEASE_TARGETS } from "@oren/packaging/target";

const scratch = mkdtempSync(join(tmpdir(), "oren-node-pty-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function writeFile(root: string, path: string, mode = 0o644): void {
  const full = join(root, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, path);
  chmodSync(full, mode);
}

/** node-pty as npm ships it: every target's prebuild, sources, scripts, ConPTY. */
function fakeNodePty(name: string, without: readonly string[] = []): string {
  const root = join(scratch, name, "source");
  const files: Array<[string, number?]> = [
    ["package.json"],
    ["LICENSE"],
    ["README.md"],
    ["binding.gyp"],
    ["lib/index.js"],
    ["lib/unixTerminal.js"],
    ["src/unix/pty.cc"],
    ["scripts/prebuild.js"],
    ["third_party/conpty/conpty.dll"],
    ["typings/node-pty.d.ts"],
    ["build/Release/pty.node"],
    ["prebuilds/darwin-arm64/pty.node"],
    ["prebuilds/darwin-arm64/spawn-helper", 0o755],
    ["prebuilds/darwin-x64/pty.node"],
    ["prebuilds/darwin-x64/spawn-helper", 0o755],
    ["prebuilds/linux-arm64/pty.node"],
    ["prebuilds/linux-x64/pty.node"],
    ["prebuilds/win32-x64/conpty.node"],
    ["prebuilds/win32-x64/conpty.pdb"],
    ["prebuilds/win32-x64/conpty_console_list.node"],
    ["prebuilds/win32-x64/conpty/conpty.dll"],
  ];
  for (const [path, mode] of files) if (!without.includes(path)) writeFile(root, path, mode);
  return root;
}

function filesUnder(root: string): string[] {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll(sep, "/"))
    .sort();
}

describe("stageNodePty", () => {
  /** The host here is a Mac; the target's binding must win, not the host's. */
  test("a cross-built Linux app gets only Linux's binding", async () => {
    const source = fakeNodePty("linux");
    const staged = join(scratch, "linux", "staged");
    await stageNodePty(source, staged, parseTarget("linux-x64"));
    expect(filesUnder(staged)).toEqual([
      "LICENSE",
      "lib/index.js",
      "lib/unixTerminal.js",
      "package.json",
      "prebuilds/linux-x64/pty.node",
    ]);
  });

  // Windows keeps no mark for a program, and no Mac app is made there.
  test.skipIf(process.platform === "win32")("a Mac app keeps spawn-helper, still executable", async () => {
    const source = fakeNodePty("mac");
    const staged = join(scratch, "mac", "staged");
    await stageNodePty(source, staged, parseTarget("darwin-arm64"));
    expect(filesUnder(staged).filter((path) => path.startsWith("prebuilds/"))).toEqual([
      "prebuilds/darwin-arm64/pty.node",
      "prebuilds/darwin-arm64/spawn-helper",
    ]);
    expect(statSync(join(staged, "prebuilds/darwin-arm64/spawn-helper")).mode & 0o111).not.toBe(0);
  });

  test("a Windows app gets both bindings, without their debug symbols", async () => {
    const source = fakeNodePty("windows");
    const staged = join(scratch, "windows", "staged");
    await stageNodePty(source, staged, parseTarget("win32-x64"));
    expect(filesUnder(join(staged, "prebuilds", "win32-x64"))).toEqual(["conpty.node", "conpty/conpty.dll", "conpty_console_list.node"].sort());
  });

  test("a target with no binding fails the package instead of shipping a dead terminal", async () => {
    const source = fakeNodePty("missing", ["prebuilds/linux-arm64/pty.node"]);
    const staged = join(scratch, "missing", "staged");
    await expect(stageNodePty(source, staged, parseTarget("linux-arm64"))).rejects.toThrow(/linux-arm64/);
  });

  test("a Mac binding without its spawn-helper is refused too", async () => {
    const source = fakeNodePty("no-helper", ["prebuilds/darwin-x64/spawn-helper"]);
    const staged = join(scratch, "no-helper", "staged");
    await expect(stageNodePty(source, staged, parseTarget("darwin-x64"))).rejects.toThrow(/spawn-helper/);
  });

  /** Guards a node-pty bump: every release target must still have a prebuild. */
  test("the installed node-pty stages for every release target", async () => {
    const source = await resolvePackage("node-pty", join(import.meta.dir, ".."));
    expect(source).toBeDefined();
    for (const name of RELEASE_TARGETS) {
      const staged = join(scratch, "installed", name);
      await stageNodePty(source!, staged, parseTarget(name));
      expect(readdirSync(join(staged, "prebuilds"))).toEqual([name]);
    }
  });
});
