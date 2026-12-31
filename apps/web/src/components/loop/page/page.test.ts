import { readPageMessage } from "@oren/genui/page";
import { describe, expect, it } from "vitest";

import { pagePathOf, pageUrl } from "./pageCall";
import { heightFollower } from "./pageHeight";
import { submitOncePerClick } from "./pageSubmit";

const PATH = "/Users/a b/.oren/attachments/thread-1/page-0c1d.html";
const finished = (output: string) => ({ output, isPartial: false, isError: false });

describe("pagePathOf", () => {
  it("finds the page however the agent's adapter hands the answer on", () => {
    const answer = `The page is in the thread. It is kept at:\n${PATH}`;
    expect(pagePathOf(finished(answer))).toBe(PATH);
    expect(pagePathOf(finished(`\`\`\`\n${answer}\n\`\`\``))).toBe(PATH);
    expect(pagePathOf(finished(JSON.stringify([{ type: "text", text: answer }])))).toBe(PATH);
    expect(pagePathOf(finished(JSON.stringify({ content: JSON.stringify([{ text: answer }]) })))).toBe(PATH);
  });

  it("finds one that came from another machine", () => {
    const moved = "/home/a/.oren/attachments/t/3-page-0c1d.html";
    expect(pagePathOf(finished(moved))).toBe(moved);
  });

  it("finds one on Windows, and takes no word before a path for a drive", () => {
    const windows = "C:/Users/a b/.oren/attachments/t/page-0c1d.html";
    expect(pagePathOf(finished(`It is kept at:\n${windows}`))).toBe(windows);
    expect(pagePathOf(finished(`path:${PATH}`))).toBe(PATH);
    expect(pageUrl(windows, null)).toBe("oren-page://local/C%3A/Users/a%20b/.oren/attachments/t/page-0c1d.html");
  });

  it("takes no other file for a page, nor a call that isn't done", () => {
    expect(pagePathOf(finished("/Users/a/site/index.html"))).toBeNull();
    expect(pagePathOf({ ...finished(PATH), isPartial: true })).toBeNull();
    expect(pagePathOf({ ...finished(PATH), isError: true })).toBeNull();
  });
});

it("names the machine a page is on", () => {
  expect(pageUrl(PATH, null)).toBe("oren-page://local/Users/a%20b/.oren/attachments/thread-1/page-0c1d.html");
  expect(pageUrl("/x.html", "m-1")).toBe("oren-page://m-1/x.html");
});

describe("heightFollower", () => {
  it("follows a page as it grows and shrinks", () => {
    let now = 0;
    const follow = heightFollower(() => (now += 1000));
    for (let height = 100; height < 5000; height += 50) expect(follow(height, 700)).toBe(height);
    expect(follow(120, 700)).toBe(120);
  });

  it("holds a page that grows with its own frame, until the frame's width changes", () => {
    let now = 0;
    const follow = heightFollower(() => (now += 16));
    let height = 100;
    for (let i = 0; i < 200; i++) height = follow(height + 16, 700);
    expect(height).toBeLessThan(600);
    expect(follow(300, 500)).toBe(300);
  });
});

it("believes only messages a page may send", () => {
  expect(readPageMessage({ type: "oren-page:size", width: 700, height: 20 })).toEqual({ type: "oren-page:size", width: 700, height: 20 });
  expect(readPageMessage({ type: "oren-page:size", width: 700, height: "20" })).toBeNull();
  expect(readPageMessage({ type: "oren-page:link", url: "https://a.b/" })).not.toBeNull();
  expect(readPageMessage({ type: "oren-page:link", url: "file:///etc/passwd" })).toBeNull();
  expect(readPageMessage("hi")).toBeNull();
});

it("reads a submission as plain data, and nothing that isn't one", () => {
  const submit = (json: unknown) => readPageMessage({ type: "oren-page:submit", json });
  const submission = { result: "Ship it", state: { region: "iad1" } };
  expect(submit(JSON.stringify(submission))).toEqual({ type: "oren-page:submit", submission });
  expect(submit(submission)).toBeNull();
  expect(submit("{")).toBeNull();
  expect(submit('{"result":1}')).toBeNull();
  expect(submit(JSON.stringify({ state: { note: "x".repeat(20_000) } }))).toBeNull();
});

it("sends one message for one click, however often the page asks", () => {
  let now = 0;
  const sent: unknown[] = [];
  const submit = submitOncePerClick(({ result }) => sent.push(result), () => now);
  for (const result of [1, 2, 3]) submit({ result, state: {} });
  now = 6000;
  submit({ result: 4, state: {} });
  expect(sent).toEqual([1, 4]);
});
