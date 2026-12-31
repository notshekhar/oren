/**
 * How to start a program so that it works on Windows too.
 *
 * Windows starts only .exe files directly. A tool npm installed (`npm`, `code`,
 * most agents' CLIs) is a .cmd script there, which has to go through cmd.exe,
 * with every character cmd reads as its own escaped. And a program without a
 * window gets a console window on screen unless it is told not to.
 */

export interface Runnable {
  readonly command: string;
  readonly args: string[];
  readonly options: { readonly windowsHide: true; readonly windowsVerbatimArguments?: true };
}

const BATCH_FILE = /\.(?:cmd|bat)$/i;
const CMD_SPECIAL = /[()\][%!^"`<>&|;, *?]/g;

export function runnable(command: string, args: readonly string[], platform: NodeJS.Platform = process.platform): Runnable {
  if (platform !== "win32" || !BATCH_FILE.test(command)) return { command, args: [...args], options: { windowsHide: true } };
  const line = [escapeForCmd(command), ...args.map((arg) => escapeForCmd(quoteArgument(arg)))].join(" ");
  return throughCmd(line);
}

/** `line` run by cmd.exe as it was typed. */
export function throughCmd(line: string): Runnable {
  return {
    command: process.env["ComSpec"] ?? "cmd.exe",
    args: ["/d", "/s", "/c", `"${line}"`],
    options: { windowsHide: true, windowsVerbatimArguments: true },
  };
}

const escapeForCmd = (text: string): string => text.replace(CMD_SPECIAL, "^$&");

/** One argument as Windows programs read their command line: backslashes count only before a quote. */
function quoteArgument(arg: string): string {
  return `"${arg.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, "$1$1")}"`;
}
