import { expect, test } from "bun:test";

import { runnable } from "./runnable.js";

test("a program is started as it is, never with a console window", () => {
  expect(runnable("/usr/bin/git", ["status"], "darwin")).toEqual({ command: "/usr/bin/git", args: ["status"], options: { windowsHide: true } });
  expect(runnable("C:\\git\\git.exe", ["a b"], "win32")).toEqual({ command: "C:\\git\\git.exe", args: ["a b"], options: { windowsHide: true } });
});

test("a .cmd goes through cmd.exe, with nothing in it left for cmd to read as its own", () => {
  const { args, options } = runnable("C:\\Program Files\\nodejs\\npm.cmd", ["install", "a&b", 'say "hi"', "C:\\end\\"], "win32");
  expect(args.slice(0, 3)).toEqual(["/d", "/s", "/c"]);
  expect(args[3]).toBe('"C:\\Program^ Files\\nodejs\\npm.cmd ^"install^" ^"a^&b^" ^"say^ \\^"hi\\^"^" ^"C:\\end\\\\^""');
  expect(options.windowsVerbatimArguments).toBe(true);
});

test.if(process.platform === "win32")("cmd.exe hands a script exactly the arguments it was given", async () => {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { execFileSync } = await import("node:child_process");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const folder = mkdtempSync(join(tmpdir(), "oren cmd "));
  writeFileSync(join(folder, "show.js"), "console.log(JSON.stringify(process.argv.slice(2)))");
  writeFileSync(join(folder, "show.cmd"), '@"%~dp0node.cmd" "%~dp0show.js" %*\r\n');
  writeFileSync(join(folder, "node.cmd"), `@"${process.execPath}" %*\r\n`);
  const given = ["plain", "two words", "C:\\end\\"];
  const { command, args, options } = runnable(join(folder, "show.cmd"), given);
  expect(JSON.parse(execFileSync(command, args, { ...options, encoding: "utf8" }))).toEqual(given);
});
