/** oren's mini app tools: an agent writes an app, oren tries it out of sight, and the person gets one that works. */
import { APP_COLORS, type AppColor, type AppIconName, type MiniApp } from "@oren/genui/app";

import { optionalString, requireString, type Params } from "../../core/handlers/table.js";
import { isTextFile, type CodeChange } from "../../miniApps/appFiles.js";
import type { ActionTry, MiniApps, SaveOutcome } from "../../miniApps/index.js";
import { textResult, type OrenTool, type ToolResult } from "../protocol.js";
import { MINI_APP_GUIDE } from "./miniAppGuide.js";

const APP_ID = { type: "string", description: "The app's id, as app_save or app_list gave it." };

export function miniAppTools(apps: MiniApps): OrenTool[] {
  return [
    {
      name: "app_guide",
      description: "How a mini app is written: its files, what its server and page can do, how it should look, and the icons. Read it before app_save.",
      inputSchema: { type: "object", properties: {} },
      run: () => textResult(MINI_APP_GUIDE),
    },
    {
      name: "app_save",
      description:
        "Make a mini app the person keeps, or change one: a page, a server and its own database, opened beside the chat. Read app_guide first: it says how the files are written. " +
        "oren tries what you send on a copy of the app's data and answers with pictures of it. It is saved and shown to the person only if it works; otherwise you get the reason, so fix it and save again.",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string", description: "The app to change. Leave it out to make a new one." },
          name: { type: "string", description: "One or two words, like an app on a phone. Required for a new app." },
          about: { type: "string", description: "What it does, in a few words." },
          icon: { type: "string", description: "One of the icons app_guide lists." },
          color: { type: "string", enum: [...APP_COLORS], description: "The icon's colour." },
          files: {
            type: "object",
            description: 'Files by path, such as "server.ts" and "page/index.html": the whole text of each. When changing an app send only the files that change; null deletes one.',
            additionalProperties: { type: ["string", "null"] },
          },
          try: {
            type: "array",
            description:
              "Actions to do, in order, before the pictures: add an example or two so it shows the app in use, and call every action you wrote or changed. It all happens on the copy; the real app gets none of it.",
            items: { type: "object", properties: { action: { type: "string" }, input: { type: "object" } }, required: ["action"] },
          },
        },
        required: ["files"],
      },
      run: async (args, { sessionId }) => {
        const outcome = await apps.save({
          id: optionalString(args, "id"),
          sessionId,
          face: {
            ...definedString(args, "name"),
            ...definedString(args, "about"),
            ...(args["icon"] === undefined ? {} : { icon: args["icon"] as AppIconName }),
            ...(args["color"] === undefined ? {} : { color: args["color"] as AppColor }),
          },
          files: filesOf(args),
          tries: triesOf(args),
        });
        return saveResult(outcome);
      },
    },
    {
      name: "app_run",
      description:
        "Use one of the person's mini apps for them: do an action it has, on its real data, as its page would. An app that is open shows the change at once. " +
        "Without an action it answers with the actions it has and their inputs, so ask that first.",
      inputSchema: {
        type: "object",
        properties: {
          id: APP_ID,
          action: { type: "string", description: "The action to do. Leave it out to see which there are." },
          input: { type: "object", description: "What the action takes." },
        },
        required: ["id"],
      },
      run: async (args) => {
        const id = requireString(args, "id");
        const action = optionalString(args, "action");
        if (!action) return textResult(JSON.stringify({ name: apps.get(id).name, actions: await apps.start(id) }, null, 2));
        return textResult(await apps.call(id, action, JSON.stringify(args["input"] ?? {})));
      },
    },
    {
      name: "app_list",
      description: "The person's mini apps, the last changed first: id, name, what each is for, the project it belongs to, and whether it runs.",
      inputSchema: { type: "object", properties: {} },
      run: () => textResult(JSON.stringify({ apps: apps.list().map(brief) }, null, 2)),
    },
    {
      name: "app_read",
      description: "A mini app's files and its log, with the errors its actions gave. Read it before you change an app you didn't just write.",
      inputSchema: { type: "object", properties: { id: APP_ID }, required: ["id"] },
      run: async (args) => {
        const id = requireString(args, "id");
        const code = Object.entries(await apps.code(id)).map(([path, bytes]) => `=== ${path}\n${isTextFile(path) ? bytes.toString("utf8") : `(${bytes.length} bytes)`}`);
        return textResult([JSON.stringify(brief(apps.get(id)), null, 2), ...code, logText(apps.log(id))].filter(Boolean).join("\n\n"));
      },
    },
  ];
}

function definedString(args: Params, key: "name" | "about"): Partial<Record<"name" | "about", string>> {
  const value = optionalString(args, key)?.trim();
  return value ? { [key]: value } : {};
}

function filesOf(args: Params): CodeChange {
  const files = args["files"];
  if (typeof files !== "object" || files === null || Array.isArray(files)) throw new Error('files must be an object: { "server.ts": "…", "page/index.html": "…" }');
  return Object.fromEntries(
    Object.entries(files).map(([path, text]) => {
      if (text !== null && typeof text !== "string") throw new Error(`${path} must be the file's text, or null to delete it.`);
      return [path, text === null ? null : Buffer.from(text)];
    }),
  );
}

function triesOf(args: Params): ActionTry[] {
  const tries = args["try"] ?? [];
  if (!Array.isArray(tries)) throw new Error("try must be a list of { action, input }.");
  return tries.map((entry: { action?: unknown; input?: unknown } | null) => {
    if (typeof entry?.action !== "string") throw new Error("Each try needs an action.");
    return { action: entry.action, input: entry.input };
  });
}

function brief({ id, name, about, project, version, state, error }: MiniApp) {
  return { id, name, about, project, version, state, ...(error ? { error } : {}) };
}

/** The renderer draws the app's card from the JSON this begins with (web: components/apps/appToolCall.ts). */
function saveResult({ app, problem, actions, answers, log, shots }: SaveOutcome): ToolResult {
  const images = shots.map(({ png }) => ({ data: png.toString("base64"), mimeType: "image/png" }));
  const page = shots[0]?.console ?? [];
  const tried = answers.map(({ action, answer }) => `${action} → ${answer.length > ANSWER_CHARS ? `${answer.slice(0, ANSWER_CHARS)}…` : answer}`);
  const details = [
    tried.length > 0 ? `Tried on a copy:\n${tried.join("\n")}` : "",
    logText(log),
    page.length > 0 ? `The page's console:\n${page.map(({ level, text }) => `[${level}] ${text}`).join("\n")}` : "",
  ].filter(Boolean);
  if (!app) return { text: [`Not saved. ${problem}`, ...details].join("\n\n"), images, isError: true };
  const saved = { id: app.id, name: app.name, version: app.version, actions: actions.map(({ name }) => name) };
  return { text: [JSON.stringify(saved), "The person sees it as a card they can open.", ...details].join("\n\n"), images };
}

const ANSWER_CHARS = 1_000;

function logText(log: ReturnType<MiniApps["log"]>): string {
  return log.length === 0 ? "" : `Log:\n${log.map(({ level, text }) => `[${level}] ${text}`).join("\n")}`;
}
