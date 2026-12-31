import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { openStore, type Store } from "../store/index.js";
import { addCommandAgent, type CommandAgent } from "./commandAgents.js";
import { adapterLaunch } from "./launch.js";
import { agentSpec, listAgents } from "./registry.js";
import { removeDir } from "../testing.js";

const PROGRAM = process.platform === "win32" ? "my-agent.cmd" : "my-agent";
let dir: string;
let store: Store;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "oren-command-agent-"));
  writeFileSync(join(dir, PROGRAM), "");
  chmodSync(join(dir, PROGRAM), 0o755);
  store = openStore(join(dir, "oren.db"));
});
afterEach(() => {
  store.db.close();
  removeDir(dir);
});

const add = (agent: Partial<CommandAgent> = {}) =>
  addCommandAgent(store.settings, { name: "My agent", command: "my-agent", args: ["acp"], env: { MODE: "fast" }, ...agent }, dir);

describe("an agent added by its command", () => {
  test("is listed, and starts its program from PATH with its arguments and variables", () => {
    const id = add();
    expect(id).toBe("custom-my-agent");
    const spec = agentSpec(store.settings, id);
    expect(spec).toMatchObject({ name: "My agent", builtin: false });
    expect(spec.registryId).toBeUndefined();
    expect(adapterLaunch(spec, { PATH: dir })).toEqual({ command: join(dir, PROGRAM), args: ["acp"], env: { PATH: dir, MODE: "fast" } });
  });

  test("can be a whole path", () => {
    const command = join(dir, PROGRAM);
    expect(adapterLaunch(agentSpec(store.settings, add({ command })), { PATH: "" }).command).toBe(command);
  });

  test("says so when its program has gone since", () => {
    const spec = agentSpec(store.settings, add());
    expect(() => adapterLaunch(spec, { PATH: "" })).toThrow("there is no program my-agent on this computer");
  });

  test("is refused without a program there is, or under a name in use", () => {
    expect(() => add({ command: "no-such-agent" })).toThrow("There is no program no-such-agent");
    expect(() => add({ command: join(dir, "nothing") })).toThrow("There is no program");
    expect(() => add({ name: "codex" })).toThrow("already an agent called codex");
    expect(listAgents(store.settings).every((agent) => agent.builtin || agent.program)).toBe(true);
  });
});
