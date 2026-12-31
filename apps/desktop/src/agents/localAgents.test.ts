import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { openStore } from "../store/index.js";
import type { Settings } from "../store/settings.js";
import { adapterLaunch, terminalAuthLaunch } from "./launch.js";
import { detectLocalAgents, LOOP } from "./localAgents.js";
import { agentSpec, listAgents } from "./registry.js";
import { onWindows, removeDir } from "../testing.js";

let dir: string;
let settings: Settings;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "oren-local-agents-"));
  settings = openStore(join(dir, "oren.db")).settings;
});
afterEach(() => {
  detectLocalAgents(undefined);
  removeDir(dir);
});

function installLoop(): string {
  const program = join(dir, onWindows ? "loop.cmd" : "loop");
  writeFileSync(program, "#!/bin/sh\n");
  chmodSync(program, 0o755);
  return program;
}

describe("loop, installed by the person", () => {
  test("is offered while its program is on the PATH", () => {
    const listed = () => listAgents(settings).some((spec) => spec.id === LOOP);
    expect(detectLocalAgents(dir)).toEqual([]);
    expect(listed()).toBe(false);
    const program = installLoop();
    expect(detectLocalAgents(dir)).toEqual([LOOP]);
    expect(detectLocalAgents(dir)).toEqual([]);
    expect(listed()).toBe(true);
    rmSync(program);
    expect(detectLocalAgents(dir)).toEqual([LOOP]);
    expect(listed()).toBe(false);
  });

  test("runs from there, and signs in with its own command", () => {
    const program = installLoop();
    detectLocalAgents(dir);
    const spec = agentSpec(settings, LOOP);
    expect(adapterLaunch(spec, { PATH: dir })).toMatchObject({ command: program, args: ["acp"] });
    expect(terminalAuthLaunch(spec, { args: ["--login"] }, { PATH: dir }).args).toEqual(["acp", "--login"]);
  });
});
