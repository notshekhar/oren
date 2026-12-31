/** What tests of every folder need because oren is tested on Windows too. */
import { rmSync } from "node:fs";

/** For a test whose stand-in program is a shell script, or whose subject Windows doesn't have. */
export const onWindows = process.platform === "win32";

/** Deletes a test's folder. Windows refuses while a database in it is open, as a test's store still is. */
export function removeDir(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch (error) {
    if (!onWindows || (error as NodeJS.ErrnoException).code !== "EBUSY") throw error;
  }
}
