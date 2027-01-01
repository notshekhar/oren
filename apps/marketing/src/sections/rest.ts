import { html } from "../html";
import { shot } from "../shots/shot";
import album from "../shots/tools.json";

type Piece = readonly [name: string, what: string, picture: keyof typeof album, alt: string];

/** Three columns of different widths, each filled from the top. */
const COLUMNS: readonly (readonly Piece[])[] = [
  [
    ["Diffs and rewind", "See what a turn changed. Go back to before a message, files included if you like.",
      "diff", "The diff panel. src/kettle.ts gains a keepWarm function and src/routes.ts a /keep-warm route."],
    ["Database panel", "Postgres, MySQL, Redshift and SQLite. You choose which ones agents may write to.",
      "database", "The rows of a table called brews: oolong for the meeting, black tea somebody forgot about."],
  ],
  [
    ["Plan limits", "What is left of each plan, and whether you're spending it faster than it refills.",
      "limits", "Claude Code has 26% of its session left and spends it faster than it refills. Codex has 78% left."],
    ["Worktrees", "A thread can have its own branch and folder, so two agents never edit the same file.",
      "worktree", "A new thread, with a menu to work in the current checkout or a new worktree."],
  ],
  [
    ["Terminals", "Beside the chat, for the thread you're in.",
      "terminal", "A terminal where bun test has just passed."],
    ["API collections", "Send, test and mock requests. Kept as files.",
      "api", "A request for coffee, answered with 418 I’m a teapot."],
    ["Goals", "It keeps going until it's done, or needs you.",
      "goal", "A thread working toward a goal: all tests pass on Linux too."],
  ],
];

const MORE: readonly (readonly [string, string])[] = [
  ["Files and browser", "In the panel beside the chat."],
  ["Device panel", "An Android device or, on a Mac, an iPhone Simulator that agents can see and tap."],
  ["Notifications", "When an agent asks or finishes while you're in another app."],
  ["Scheduled tasks", "For the things you'd rather have finished before breakfast."],
  ["Skills and MCP servers", "Add them once. Every agent gets the ones you switch on."],
  ["Import", "Bring in the conversations from your agents' own apps."],
  ["Branch from any message", "Try the other idea without losing this one."],
  ["Pets", "Animals on your desktop that tell you when a thread is done. Off by default. We're professionals."],
];

/** Up to here they stand in one or two columns (plain.css), too narrow for the words in the wide pictures. */
const TWO_COLUMNS_UP_TO = 999;

const piece = ([title, what, name, alt]: Piece): string => html`<li><div class="shot">${shot({ section: "tools", album, name, alt, narrowUpTo: TWO_COLUMNS_UP_TO })}</div><h3>${title}</h3><p>${what}</p></li>`;

export const rest = html`<section class="rest wrap" id="rest"><h2>Everything else you get.</h2>
  <div class="pieces">${COLUMNS.map((pieces) => html`<ul>${pieces.map(piece)}</ul>`)}</div>
  <dl>${MORE.map(([name, what]) => html`<div><dt>${name}</dt><dd>${what}</dd></div>`)}</dl></section>`;
