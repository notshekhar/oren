import { describe, expect, it } from "vitest";
import { lastTerminalLine, plainTerminalText } from "./terminalText";

describe("terminal output as text", () => {
  it("drops colours, titles and the frames a progress bar drew over", () => {
    expect(plainTerminalText("\u001b]0;dev\u0007\u001b[32mready\u001b[0m in 3s\r\n10%\r50%\r100%\n\n")).toBe("ready in 3s\n100%");
  });

  it("finds the newest line that says something", () => {
    expect(lastTerminalLine("building\n  \u001b[1mwatching for changes\u001b[0m\r\n\n")).toBe("watching for changes");
    expect(lastTerminalLine("")).toBe("");
  });
});
