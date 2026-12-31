import { accessSync, constants } from "node:fs";
import { delimiter, join } from "node:path";

/** What Windows runs by a bare name. Never the name alone: npm puts a Unix script beside each .cmd. */
const WINDOWS_ENDINGS = [".exe", ".cmd", ".bat"];

/** The first executable named `name` on PATH; on Windows with the ending it has there. */
export function findOnPath(name: string, path: string | undefined, platform: NodeJS.Platform = process.platform): string | undefined {
  const files = platform === "win32" && !/\.\w+$/.test(name) ? WINDOWS_ENDINGS.map((ending) => name + ending) : [name];
  for (const dir of (path ?? "").split(delimiter)) {
    if (!dir) continue;
    const found = files.map((file) => join(dir, file)).find(isExecutable);
    if (found) return found;
  }
  return undefined;
}

function isExecutable(file: string): boolean {
  try {
    accessSync(file, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}
