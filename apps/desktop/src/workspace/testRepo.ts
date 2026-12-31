/**
 * Real git repositories in temp folders, for tests at git's seam. Each is
 * removed after the test; git runs with a fixed identity and no user config,
 * so a test never reads or writes the person's own.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach } from "bun:test";

import { removeDir } from "../testing";

const made: string[] = [];

afterEach(() => {
    for (const dir of made.splice(0)) removeDir(dir);
});

const GIT_ENV = {
    ...process.env,
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
};

/** A temp folder removed after the test; real path, so it compares equal to what git prints. */
export function tempDir(prefix = "oren-git-"): string {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
    made.push(dir);
    return dir;
}

export interface TestRepo {
    readonly dir: string;
    git(...args: string[]): string;
    write(path: string, contents: string): void;
}

export function testRepo(dir = tempDir()): TestRepo {
    const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, env: GIT_ENV }).toString().trim();
    git("init", "-q", "-b", "main");
    // Git for Windows would otherwise write files back with other line ends than the test gave them.
    git("config", "core.autocrlf", "false");
    const write = (path: string, contents: string) => writeFileSync(join(dir, path), contents);
    write("README.md", "hello\n");
    git("add", ".");
    git("commit", "-qm", "first");
    return { dir, git, write };
}
