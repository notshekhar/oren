/**
 * oren's page tools: an agent writes HTML — a chart, a diagram, a mockup, a
 * small simulation — checks a picture of it, and shows it in the thread where
 * it called the tool (after t3code's html_preview and html_render). The page
 * is a file kept with the thread's images, so it is deleted and moved with it.
 */
import { randomUUID } from "node:crypto";

import { withForwardSlashes } from "@oren/genui/filePath";
import { PAGE_SUBMIT_ATTRIBUTE } from "@oren/genui/page";
import { formatUiSubmission } from "@oren/genui/submission";

import { optionalString, requireString, type Params } from "../../core/handlers/table.js";
import type { MessageImages } from "../../core/messageImages.js";
import { readPage } from "../../pages/pageSource.js";
import { textResult, type OrenTool } from "../protocol.js";

export interface ConsoleLine {
  readonly level: string;
  readonly text: string;
}

export interface PageShot {
  readonly png: Buffer;
  readonly contentHeight: number;
  /** How much of it the picture shows. */
  readonly shownHeight: number;
  readonly console: readonly ConsoleLine[];
}

/** Draws a page out of sight and takes its picture (window/pagePreview.ts). */
export type PagePreview = (
  html: string,
  options: { readonly width: number; readonly appearance?: "light" | "dark" | undefined },
) => Promise<PageShot>;

export interface PageToolDeps {
  readonly files: Pick<MessageImages, "keepPiece">;
  readonly preview: PagePreview;
}

/** The chat's width in a middling window: a page fills it, whatever it is. */
const USUAL_WIDTH = 960;
const MIN_WIDTH = 240;
const MAX_WIDTH = 1600;

const PAGE_INPUT = {
  html: { type: "string", description: "The page's HTML. Pass this or path, not both." },
  path: { type: "string", description: "Absolute path of an .html file with the page." },
};

const RULES =
  "The page has no network: write its CSS and JavaScript inline, and draw charts and diagrams yourself with SVG, canvas or HTML — no CDN " +
  "scripts, fonts or remote images. An <img> may point at a local picture by absolute path; oren puts it in the page.";

const LAYOUT =
  `The frame fills the chat's width, often about ${USUAL_WIDTH}px but anything from 400 to 1600 as the window and its panels change, and is as tall as ` +
  "the page. Make the layout fluid and use the room: wide charts, columns that wrap; keep running text under 75 characters a line. Let content set the " +
  "height: vh units are refused. It sits right on the thread's background: give html, body and the outermost element no background, border, card, " +
  "side padding or big title. A box that needs its own background gets 16px padding and var(--radius) corners. Put a wide table in an " +
  "overflow-x:auto box, and give charts a height in pixels.";

const THEME =
  "Colour only with these CSS variables, already set on :root to the person's theme, light or dark: --background, --foreground, --card, " +
  "--popover, --secondary, --muted, --primary, --destructive, --warning, --success, --info (each has a -foreground), --border, --input, --ring, " +
  "--chart-1 to --chart-6, --radius, --font-sans, --font-mono. Text, background and font are set for you.";

const SUBMIT_EXAMPLE = formatUiSubmission("Deploy", { result: "Ship it", state: { region: "iad1" } });

const SUBMIT =
  `To get the person's input back, mark a form: <form ${PAGE_SUBMIT_ATTRIBUTE}> with named fields and a submit button. For a choice that isn't a ` +
  "form, call oren.submit(value) in a click handler, with any JSON value. Either reaches you as their next message, with the page's title, the " +
  `button or value as result and the fields as state:\n${SUBMIT_EXAMPLE}\nNothing waits for it: finish your reply, and don't stop for an answer.`;

export function pageTools({ files, preview }: PageToolDeps): OrenTool[] {
  return [
    {
      name: "html_preview",
      description:
        "Look at an HTML page before you show it with html_render: returns a picture of it, its height and what it wrote to the console. " +
        `The person doesn't see it. ${RULES} The layout and theme rules are in html_render.`,
      inputSchema: {
        type: "object",
        properties: {
          ...PAGE_INPUT,
          width: { type: "integer", description: `Width in pixels, ${MIN_WIDTH} to ${MAX_WIDTH}; ${USUAL_WIDTH} by default. Look at a narrow one too when the page has columns.` },
          appearance: { type: "string", enum: ["light", "dark"], description: "The theme to draw it in; the system's by default." },
        },
      },
      run: async (args) => {
        const width = widthOf(args["width"]);
        const shot = await preview(await pageOf(args), { width, appearance: appearanceOf(args["appearance"]) });
        return { text: describe(shot, width), images: [{ data: shot.png.toString("base64"), mimeType: "image/png" }] };
      },
    },
    {
      name: "html_render",
      description:
        "Show an HTML page inside this thread, where you call this: a chart, a diagram, a table, a mockup, a calculator, a small simulation. " +
        "It is live: its scripts run and the person can use it. Every number in it must be real. Don't describe or announce it afterwards; they " +
        `see it. ${RULES} ${LAYOUT} ${THEME} ${SUBMIT}`,
      inputSchema: {
        type: "object",
        properties: { title: { type: "string", description: "What the page shows, in a few words." }, ...PAGE_INPUT },
        required: ["title"],
      },
      run: async (args, { sessionId }) => {
        requireString(args, "title");
        const html = await pageOf(args);
        const path = files.keepPiece(sessionId, `page-${randomUUID()}.html`, { bytes: Buffer.from(html), first: true });
        // The renderer draws the page from this path (web: components/loop/page/pageCall.ts).
        return textResult(`The page is in the thread. It is kept at:\n${withForwardSlashes(path)}`);
      },
    },
  ];
}

function pageOf(args: Params): Promise<string> {
  return readPage({ html: optionalString(args, "html"), path: optionalString(args, "path") });
}

function widthOf(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, value))) : USUAL_WIDTH;
}

function appearanceOf(value: unknown): "light" | "dark" | undefined {
  return value === "light" || value === "dark" ? value : undefined;
}

function describe({ contentHeight, shownHeight, console }: PageShot, width: number): string {
  const cut = contentHeight > shownHeight ? ` The picture stops at ${shownHeight}px.` : "";
  const lines = console.map(({ level, text }) => `[${level}] ${text}`);
  return [`${width}px wide, ${contentHeight}px tall.${cut}`, lines.length > 0 ? `Console:\n${lines.join("\n")}` : "Nothing in the console."].join("\n");
}
