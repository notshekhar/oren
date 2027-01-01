import { expect, test } from "bun:test";
import { mkdirSync, rmSync, utimesSync } from "node:fs";
import { join } from "node:path";

import { tempDir, testRepo } from "../testRepo";
import { uncommitted } from "./uncommitted";

const HOUR_MS = 3_600_000;

function folderOfRepos(...names: string[]) {
    const root = tempDir();
    const repos = names.map((name) => {
        mkdirSync(join(root, name));
        return testRepo(join(root, name));
    });
    return { root, repos };
}

test("a folder that only holds repositories has theirs, the latest first, and none from long ago", async () => {
    const { root, repos } = folderOfRepos("old", "first", "last", "clean");
    const age = (index: number, hours: number) => {
        repos[index]!.write("a b.ts", "x");
        const at = new Date(Date.now() - hours * HOUR_MS);
        utimesSync(join(repos[index]!.dir, "a b.ts"), at, at);
    };
    age(0, 100);
    age(1, 5);
    age(2, 1);
    const found = await uncommitted([root, join(root, "last"), join(root, "gone")], Date.now() - 48 * HOUR_MS);
    expect(found.map(({ folder, files }) => [folder, files])).toEqual([
        [join(root, "last"), ["a b.ts"]],
        [join(root, "first"), ["a b.ts"]],
    ]);
});

test("a deleted and a renamed file count, a repository inside does not", async () => {
    const { dir, git, write } = testRepo();
    write("gone.ts", "1");
    write("before.ts", "a longer text, so that git sees the same file");
    git("add", ".");
    git("commit", "-qm", "second");
    rmSync(join(dir, "gone.ts"));
    git("mv", "before.ts", "after.ts");
    mkdirSync(join(dir, "inside"));
    testRepo(join(dir, "inside"));
    const [repo] = await uncommitted([dir], Date.now() - HOUR_MS);
    expect(repo?.files.toSorted()).toEqual(["after.ts", "before.ts", "gone.ts"]);
});
