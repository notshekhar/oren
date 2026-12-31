import { expect, test } from "bun:test";

import { windowsTerminalScript } from "./terminal.js";

test("a Windows sign-in script quotes what it runs, and keeps a % from being a variable", () => {
  const script = windowsTerminalScript({ command: "C:\\Program Files\\claude.exe", args: ["login", "100%"], env: { CLAUDE_CONFIG_DIR: "C:\\a&b" } }, "Sign in", {});
  const lines = script.split("\r\n");
  expect(lines).toContain('set "CLAUDE_CONFIG_DIR=C:\\a&b"');
  expect(lines).toContain('call "C:\\Program Files\\claude.exe" "login" "100%%"');
});
