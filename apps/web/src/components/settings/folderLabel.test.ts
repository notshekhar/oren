import { describe, expect, it } from "vitest";

import { folderName, tildePath } from "./folderLabel";

describe("a folder in Settings", () => {
  it.each([
    ["/Users/me/code/oren/", "~/code/oren/", "oren"],
    ["C:\\Users\\me\\code\\oren", "~\\code\\oren", "oren"],
    ["/", "/", "/"],
  ])("%s", (path, short, name) => {
    expect(tildePath(path)).toBe(short);
    expect(folderName(path)).toBe(name);
  });
});
