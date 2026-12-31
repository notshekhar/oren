/** How Settings writes a folder: its path with the home part as `~`, and its own name. */

import { baseName } from "../../lib/filePaths";

export function tildePath(path: string): string {
  return path.replace(/^(?:\/(?:Users|home)\/[^/]+|[A-Za-z]:[\\/]Users[\\/][^\\/]+)/, "~");
}

/** The last part of the path, ignoring a trailing slash. */
export function folderName(path: string): string {
  return baseName(path.replace(/[\\/]+$/, "")) || path;
}
