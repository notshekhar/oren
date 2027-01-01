/** The repositories somebody left changes in lately: a project itself, or those in a folder that only holds some. */
import { lstat, readdir, realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { parsePorcelainV2 } from "../porcelain";
import { readGit } from "./run";

export interface UncommittedRepo {
    readonly folder: string;
    /** From the repository's own folder; a deleted file too. */
    readonly files: readonly string[];
    /** When the latest of them changed. */
    readonly changedAt: number;
}

/** More than this is something like a build, which nobody commits in passing. */
const MOST_FILES = 300;

const changedAt = (path: string): Promise<number | null> =>
    lstat(path).then(
        ({ mtimeMs }) => mtimeMs,
        () => null,
    );

async function reposIn(folder: string): Promise<string[]> {
    const own = (await readGit(folder, ["rev-parse", "--show-toplevel"]))?.trim();
    // git writes it with / on Windows too, where the same folder is known with \.
    if (own) return [resolve(own)];
    // macOS asks the person before an app may look into the folders in there.
    if (folder === homedir()) return [];
    const entries = await readdir(folder, { withFileTypes: true });
    const children = entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith(".")).map(({ name }) => join(folder, name));
    const isRepo = await Promise.all(children.map(async (child) => (await changedAt(join(child, ".git"))) !== null));
    return children.filter((_, index) => isRepo[index]);
}

/** A deleted file has no time of its own; the folder it was in has. */
const lastChange = async (path: string): Promise<number> => (await changedAt(path)) ?? (await changedAt(dirname(path))) ?? 0;

async function changesIn(folder: string): Promise<UncommittedRepo | null> {
    // A rename as the two files it is, so that both are committed.
    const output = await readGit(folder, ["status", "--porcelain=v2", "-z", "--no-renames", "--untracked-files=all"]);
    const entries = parsePorcelainV2(output ?? "");
    // A merge is finished in oren, not from here.
    if (entries.some(({ conflict }) => conflict !== undefined)) return null;
    // Only a repository inside this one is listed as a folder; committed, it would be an empty link.
    const files = entries.map(({ path }) => path).filter((path) => !path.endsWith("/"));
    if (files.length === 0 || files.length > MOST_FILES) return null;
    const times = await Promise.all(files.map((path) => lastChange(join(folder, path))));
    return { folder, files, changedAt: Math.max(...times) };
}

/** Those changed after `since`, the latest first. A folder that is gone has none. */
export async function uncommitted(folders: readonly string[], since: number): Promise<UncommittedRepo[]> {
    const real = await Promise.all(folders.map((folder) => realpath(folder).catch(() => null)));
    const known = [...new Set(real)].filter((folder) => folder !== null);
    const repos = new Set((await Promise.all(known.map((folder) => reposIn(folder).catch(() => [])))).flat());
    const found = await Promise.all([...repos].map(changesIn));
    return found.filter((repo) => repo !== null && repo.changedAt >= since).toSorted((a, b) => b!.changedAt - a!.changedAt) as UncommittedRepo[];
}
