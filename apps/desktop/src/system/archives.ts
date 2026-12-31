/** Unpacking archives with the tools the system comes with. */
import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

export interface UnpackOptions {
  readonly timeout: number;
  /** Leave out this many folders at the start of every path. Tar archives only. */
  readonly strip?: number;
}

/** Whether the file is one `unpackArchive` can open. */
export function isArchive(file: string): boolean {
  return /\.(?:zip|tar\.gz|tgz|tar\.xz|tar\.bz2|tar)$/i.test(file);
}

export async function unpackArchive(archive: string, dir: string, { timeout, strip = 0 }: UnpackOptions): Promise<void> {
  const options = { timeout, windowsHide: true };
  if (/\.zip$/i.test(archive) && process.platform !== "win32") {
    await run("unzip", ["-q", "-o", archive, "-d", dir], options);
    return;
  }
  await run(tarProgram(), ["-xf", archive, "-C", dir, ...(strip ? [`--strip-components=${strip}`] : [])], options);
}

/** Windows' own tar also opens zips. Git's, often first on the PATH, takes the `C:` of a path for another computer. */
export function tarProgram(): string {
  if (process.platform !== "win32") return "tar";
  return join(process.env["SystemRoot"] ?? "C:\\Windows", "System32", "tar.exe");
}
