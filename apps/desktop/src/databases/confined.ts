/** Keeping what SQLite runs to one statement and one file. */
import { constants } from "node:sqlite";

/**
 * Whether an authorizer's `action` opens another file: `ATTACH`, or `VACUUM INTO`,
 * which attaches the file it writes. A plain `VACUUM` attaches one without a name.
 */
export function isOtherFile(action: number, file: string | null): boolean {
  return action === constants.SQLITE_ATTACH && file !== "";
}

/** SQLite reads one statement and says nothing about the rest, which would look like it ran. */
export function assertAllRead(sent: string, read: string): void {
  const rest = sent.slice(sent.indexOf(read) + read.length).replace(/\/\*[\s\S]*?(?:\*\/|$)|--[^\n]*|[;\s]/g, "");
  if (rest !== "") throw new Error("Send one statement at a time.");
}
