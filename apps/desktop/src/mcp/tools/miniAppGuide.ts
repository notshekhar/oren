/**
 * How to write a mini app, for the agent about to. It is `app_guide`'s answer
 * and not part of `app_save`'s description, which every thread carries whether
 * it makes an app or not.
 */
import { APP_ICONS } from "@oren/genui/app";

const EXAMPLE_SERVER = `export default {
  schema: ["CREATE TABLE drinks (id INTEGER PRIMARY KEY, kind TEXT NOT NULL, at INTEGER NOT NULL)"],
  actions: {
    add_drink: {
      description: "Log a drink",
      input: { kind: { type: "string", enum: ["water", "coffee"] } },
      run({ kind }, { db }) { db.run("INSERT INTO drinks (kind, at) VALUES (?, ?)", [kind, Date.now()]); },
    },
    drinks_since: {
      description: "Drinks since a time, newest first",
      input: { since: { type: "number" } },
      run({ since }, { db }) { return db.all("SELECT * FROM drinks WHERE at >= ? ORDER BY at DESC", [since]); },
    },
  },
};`;

const SERVER_RULES =
  `server.ts, for example:\n${EXAMPLE_SERVER}\n` +
  "- schema: SQLite statements that each run once in the data's life, in order. Never edit one that has been saved; add another at the end (ALTER TABLE …).\n" +
  "- actions: everything the page does with data. Agents use them too, with app_run, so each says what it is for and its input fields: { type, enum?, optional? }, required unless optional. " +
  "An action's writes are saved together, or not at all if it throws. Return plain JSON.\n" +
  "- db.all(sql, values) gives rows, db.get one row or null, db.run { changes, lastInsertRowid }. They answer at once, without await.\n" +
  "- It runs in a sealed box: no network, files, timers, npm packages, Node or Intl. It has db, console, Date and crypto.randomUUID(), and can import its own .ts files. " +
  "Nothing in memory lasts between two actions; keep everything in db. An action has 10 seconds.";

const PAGE_RULES =
  "page/index.html is a normal page, and can load other files in page/ by relative path (plain .js and .css; nothing compiles them). " +
  "`await oren.call(\"add_drink\", { kind: \"water\" })` does an action and gives its answer, or throws its error. It has no network. " +
  "`oren.onChange(() => …)` calls you when the data was changed by somebody else, an agent or another window, and not by this page's own calls: read again and redraw what differs. " +
  "Without it the whole page is loaded again then. " +
  "Don't use localStorage for data, or alert, confirm, prompt and downloads, which do nothing here: ask inside the page.";

const LOOK_RULES =
  "It opens in a panel beside the chat, usually about 480px wide and 640 tall, sometimes the whole window: make it fluid, and let it scroll. " +
  "Make it look like a well-made app, not a web form: a clear main thing, good spacing, your own buttons and controls, empty states, quick feedback. " +
  "Colour with these CSS variables, set to the person's theme, light or dark: --background, --foreground, --card, --secondary, --muted, --primary, " +
  "--destructive, --warning, --success, --info (each has a -foreground), --border, --input, --ring, --chart-1 to --chart-6, --radius, --font-sans, --font-mono. " +
  "Don't put the app's name in a big title: the tab has it.";

export const MINI_APP_GUIDE = [
  "A mini app's files are server.ts and page/index.html, and what those load. Their data is kept through every change.",
  SERVER_RULES,
  PAGE_RULES,
  LOOK_RULES,
  "app_save answers with a picture in the light and the dark theme. Look at them, and save again if it could look better.",
  `Icons: ${APP_ICONS.join(", ")}.`,
].join("\n\n");
