import { describe, expect, test } from "bun:test";

import { isAbsolutePath, pathToUrlPathname, urlPathnameToPath, withForwardSlashes } from "@oren/genui/filePath";

describe("a file's path in a URL", () => {
  test.each([
      ["/Users/me/a b#1.png", "/Users/me/a%20b%231.png", "/Users/me/a b#1.png"],
      ["C:\\Users\\me\\a b.png", "/C%3A/Users/me/a%20b.png", "C:/Users/me/a b.png"],
      ["/odd\\name.png", "/odd%5Cname.png", "/odd\\name.png"],
  ])("%s", (path, pathname, back) => {
      expect(pathToUrlPathname(path)).toBe(pathname);
      expect(urlPathnameToPath(new URL(`oren-image://local${pathname}`).pathname)).toBe(back);
  });
});

test("knows an absolute path of either system", () => {
  expect(["/a", "C:\\a", "d:/a"].every(isAbsolutePath)).toBe(true);
  expect(["a/b", "//host/a", "C:a", "https://a"].some(isAbsolutePath)).toBe(false);
});

test("turns only a Windows path's backslashes", () => {
  expect(withForwardSlashes("C:\\a\\b")).toBe("C:/a/b");
  expect(withForwardSlashes("/a\\b")).toBe("/a\\b");
});
