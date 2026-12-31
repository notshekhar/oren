import { expect, it } from "vitest";

import { runScriptLine } from "./signInTerminal";

it("runs a script in the machine's own shell, whatever is in its path", () => {
  expect(runScriptLine("/tmp/it's here/sign-in.command")).toBe(`'/tmp/it'\\''s here/sign-in.command'`);
  expect(runScriptLine("C:\\Users\\o'neil\\sign-in.cmd")).toBe(`& 'C:\\Users\\o''neil\\sign-in.cmd'`);
});
