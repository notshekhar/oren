import { expect, it } from "vitest";

import { plainLine } from "./plainLine";

it("keeps a reply's words and drops its marks", () => {
  expect(plainLine("## Fixed\n\nThe **rail** in `Rail.tsx` is *thin* now, see [the doc](https://x.dev/a).", 200)).toBe(
    "Fixed The rail in Rail.tsx is thin now, see the doc.",
  );
  expect(plainLine("- one\n- two\n\n1. three\n> four", 200)).toBe("one two three four");
  expect(plainLine("| a | b |\n| --- | --- |\n| 1 | 2 |", 200)).toBe("a b 1 2");
});

it("leaves names and sums alone", () => {
  expect(plainLine("use last_prompt_at, 2 * 3 * 4", 200)).toBe("use last_prompt_at, 2 * 3 * 4");
});

it("drops code blocks, one cut off in the middle too", () => {
  expect(plainLine("Run:\n```sh\nrm -rf x\n```\nThen wait.", 200)).toBe("Run: Then wait.");
  expect(plainLine("Run:\n```sh\nbun te", 200)).toBe("Run:");
});

it("cuts a long one", () => {
  expect(plainLine("one two three", 8)).toBe("one two…");
});
