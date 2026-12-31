/** oren's page tools as an agent calls them: what is kept, what is refused, and what the agent gets back. */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, normalize } from "node:path";

import { PAGE_FILE } from "@oren/genui/page";

import { MessageImages } from "../../core/messageImages.js";
import { McpSession } from "../protocol.js";
import { pageTools, type PagePreview } from "./pages.js";

const folders: string[] = [];
afterEach(() => folders.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true })));

function session(preview: PagePreview = async () => ({ png: Buffer.from("png"), contentHeight: 90, shownHeight: 90, console: [] })) {
  const home = mkdtempSync(join(tmpdir(), "oren-pages-"));
  folders.push(home);
  const files = new MessageImages(join(home, "attachments"));
  const mcp = new McpSession(() => pageTools({ files, preview }), { sessionId: "thread-1" }, { name: "oren", version: "0", instructions: "" });
  const call = async (name: string, args: Record<string, unknown>) => {
    const response = await mcp.handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
    const { content, isError } = (response as { result: { content: Record<string, string>[]; isError?: boolean } }).result;
    return { text: content[0]!["text"]!, image: content[1], isError: isError === true };
  };
  return { home, files, call };
}

const keptPath = (text: string) => text.split("\n").at(-1)!;

describe("html_render", () => {
  test("keeps the page with the thread's files, where the frame may load it, until the thread is deleted", async () => {
    const { call, files } = session();
    const { text } = await call("html_render", { title: "Sales", html: "<p>hi</p>" });
    expect(readFileSync(keptPath(text), "utf8")).toBe("<p>hi</p>");
    expect(keptPath(text)).toMatch(PAGE_FILE);
    expect(files.list("thread-1")).toEqual([normalize(keptPath(text))]);
    files.forget("thread-1");
    expect(files.list("thread-1")).toEqual([]);
  });

  test("reads a page from a file, and puts its local pictures inside it", async () => {
    const { call, home } = session();
    writeFileSync(join(home, "a b.png"), "picture");
    writeFileSync(join(home, "page.html"), `<img alt="x" src="${join(home, "a b.png")}">`);
    const { text } = await call("html_render", { title: "Shot", path: join(home, "page.html"), html: " " });
    expect(readFileSync(keptPath(text), "utf8")).toBe(`<img alt="x" src="data:image/png;base64,${Buffer.from("picture").toString("base64")}">`);
  });

  test("refuses what would not work in the frame, and says why", async () => {
    const { call, files } = session();
    const refused = async (args: Record<string, unknown>) => {
      const { text, isError } = await call("html_render", { title: "x", ...args });
      expect(isError).toBe(true);
      return text;
    };
    expect(await refused({ html: "<style>main{min-height:calc(100vh - 20px)}</style>" })).toContain("100vh");
    expect(await refused({ html: '<img src="https://example.com/a.png">' })).toContain("no network");
    expect(await refused({ html: '<img src="/nowhere/a.png">' })).toContain("no picture at /nowhere/a.png");
    expect(await refused({ path: "/etc/passwd" })).toContain(".html file");
    expect(await refused({})).toContain("exactly one");
    expect(files.list("thread-1")).toEqual([]);
  });
});

test("html_preview hands back a picture, the full height and the console, and keeps nothing", async () => {
  const { call, files } = session(async (html, { width, appearance }) => ({
    png: Buffer.from(`${html} ${width} ${appearance}`),
    contentHeight: 4000,
    shownHeight: 3000,
    console: [{ level: "error", text: "x is not defined" }],
  }));
  const { text, image } = await call("html_preview", { html: "<p>", width: 99, appearance: "dark" });
  expect(text).toContain("240px wide, 4000px tall. The picture stops at 3000px.");
  expect(text).toContain("[error] x is not defined");
  expect(Buffer.from(image!["data"]!, "base64").toString()).toBe("<p> 240 dark");
  expect(files.list("thread-1")).toEqual([]);
});
