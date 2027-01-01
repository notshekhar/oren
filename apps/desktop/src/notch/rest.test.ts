import { expect, test } from "bun:test";
import { join } from "node:path";

import { openStore } from "../store/index.js";
import { runStackedAction, type GitStackedActionInput } from "../workspace/gitActions.js";
import { uncommitted } from "../workspace/git/uncommitted.js";
import { tempDir, testRepo } from "../workspace/testRepo.js";
import { NotchRest } from "./rest.js";

const MIDNIGHT = new Date().setHours(0, 0, 0, 0);

test("counts the person's own threads of today, each once", () => {
  let now = MIDNIGHT - 1000;
  const { sessions } = openStore(":memory:", () => now);
  const add = (id: string, more = {}) => sessions.create({ id, cwd: "/p", provider: "claude-code", model: "opus", ...more });
  for (const id of ["yesterday", "goes on"]) {
    add(id);
    sessions.notePrompt(id);
  }
  now = MIDNIGHT + 1000;
  const rest = new NotchRest({ sessions, host: { call: async () => [] }, now: () => now });
  expect(rest.today).toBe(0);
  add("new");
  add("helper", { parentId: "new", kind: "subagent" });
  add("never sent");
  for (const id of ["goes on", "new", "new", "helper"]) sessions.notePrompt(id);
  expect(rest.today).toBe(2);
});

test("commits the files that were picked, a deleted one too, and only in a folder it told of", async () => {
  const { dir, git, write } = testRepo();
  git("config", "user.name", "t");
  git("config", "user.email", "t@t");
  write("picked.ts", "1");
  write("left.ts", "1");
  git("rm", "-q", "README.md");
  const { sessions } = openStore(":memory:");
  sessions.create({ id: "a", cwd: dir, provider: "claude-code", model: "opus" });
  const host = {
    call: async (method: string, params: unknown) => {
      const { folders, since } = params as { folders: string[]; since: number };
      if (method === "git.uncommitted") return uncommitted(folders, since);
      return { ok: true, value: await runStackedAction(dir, params as GitStackedActionInput, { emit: () => {} }) };
    },
  };
  const rest = new NotchRest({ sessions, host });
  await expect(rest.commit(dir, ["picked.ts"], "Too soon")).rejects.toThrow("nothing to commit");
  const [repo] = await rest.uncommitted();
  expect(repo).toMatchObject({ folder: join(dir), files: ["README.md", "left.ts", "picked.ts"] });
  await rest.commit(dir, ["README.md", "picked.ts"], "Pick one");
  expect(git("show", "--name-status", "--format=%s", "HEAD")).toBe("Pick one\n\nD\tREADME.md\nA\tpicked.ts");
  expect(git("status", "--porcelain")).toBe("?? left.ts");
  await expect(rest.commit(tempDir(), ["a"], "Elsewhere")).rejects.toThrow("nothing to commit");
});
