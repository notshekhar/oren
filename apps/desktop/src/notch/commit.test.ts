import { afterEach, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runStackedAction, type GitStackedActionInput } from "../workspace/gitActions.js";
import { commitFiles } from "./commit.js";

const folders: string[] = [];
afterEach(async () => {
  for (const folder of folders.splice(0)) await rm(folder, { recursive: true, force: true });
});

async function repository() {
  const cwd = await mkdtemp(join(tmpdir(), "notch-commit-"));
  folders.push(cwd);
  const git = async (...args: string[]) => (await new Response(Bun.spawn(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd }).stdout).text()).trim();
  await git("init", "-q");
  await git("config", "user.name", "t");
  await git("config", "user.email", "t@t");
  await git("commit", "-q", "--allow-empty", "-m", "first");
  const host = { call: async (_method: string, params: unknown) => ({ ok: true, value: await runStackedAction(cwd, params as GitStackedActionInput, { emit: () => {} }) }) };
  return { cwd, git, commit: (files: string[], message: string) => commitFiles({ thread: async () => ({ cwd, provider: "claude-code" }), host }, "a", files, message) };
}

test("commits what the turn changed, and leaves what the person staged themselves", async () => {
  const { cwd, git, commit } = await repository();
  await Promise.all(["turn.ts", "mine.ts", "loose.ts"].map((name) => writeFile(join(cwd, name), name)));
  await git("add", "mine.ts");
  await commit(["turn.ts"], "Name the moons");
  expect(await git("show", "--name-only", "--format=%s", "HEAD")).toBe("Name the moons\n\nturn.ts");
  expect(await git("status", "--porcelain")).toBe("A  mine.ts\n?? loose.ts");
});
