/** Does the steps of a turn. Files are really changed and oren's tools really called; commands only say what they would print. */
import { join } from "node:path";
import type { Step } from "../world/steps";
import { dayOf } from "../world/day";
import { callOren, type McpServer } from "./oren";
import { nextId, request, write } from "./wire";

/** What an agent knows about a session it opened. */
export interface Session {
  readonly id: string;
  readonly folder: string;
  readonly oren?: McpServer;
}

const MINUTE_MS = 60_000;
/** ACP's "Quota exceeded". */
const QUOTA_EXCEEDED = -32003;

/** Ends the turn as a failure, the way the agent would report it. */
export class TurnFailure extends Error {
  constructor(message: string, readonly code = -32000, readonly data?: object) {
    super(message);
  }
}

/** About as fast as an agent writes. */
const WORD_MS = 90;

const never = (): Promise<never> => new Promise(() => {});

const send = ({ id }: Session, update: object): void => write({ method: "session/update", params: { sessionId: id, update } });
const speak = (session: Session, sessionUpdate: string, text: string): void => send(session, { sessionUpdate, content: { type: "text", text } });

async function tell(session: Session, text: string): Promise<void> {
  for (const word of text.split(/(?<=\s)/)) {
    speak(session, "agent_message_chunk", word);
    await Bun.sleep(WORD_MS);
  }
}

function begin(session: Session, name: string, rawInput: object): string {
  const toolCallId = `call-${process.pid}-${nextId()}`;
  send(session, { sessionUpdate: "tool_call", toolCallId, name, title: name, status: "in_progress", rawInput });
  return toolCallId;
}

function call(session: Session, name: string, rawInput: object, rawOutput: string): void {
  send(session, { sessionUpdate: "tool_call_update", toolCallId: begin(session, name, rawInput), status: "completed", rawOutput });
}

async function change(path: string, from: string, to: string): Promise<void> {
  const file = Bun.file(path);
  const text = await file.text();
  if (!text.includes(from)) throw new Error(`${path} has no: ${from}`);
  await Bun.write(file, text.replace(from, () => to));
}

const askPermission = (session: Session, command: string): Promise<unknown> => request("session/request_permission", {
  sessionId: session.id,
  toolCall: { toolCallId: begin(session, "Bash", { command }), title: "Run a command", kind: "execute", rawInput: { command } },
  options: [{ optionId: "once", name: "Allow once", kind: "allow_once" }, { optionId: "always", name: "Always allow", kind: "allow_always" }, { optionId: "no", name: "Reject", kind: "reject_once" }],
});

const askChoice = ({ id }: Session, message: string, choices: readonly (readonly [string, string])[]): Promise<unknown> => request("elicitation/create", {
  sessionId: id, mode: "form", message,
  requestedSchema: {
    type: "object", required: ["answer"],
    properties: { answer: { type: "string", oneOf: choices.map(([title, description]) => ({ const: title, title, description })) } },
  },
});

async function useOren(session: Session, tool: string, args: object): Promise<string> {
  if (!session.oren) throw new Error("oren gave this session no tools");
  const answer = await callOren(session.oren, tool, args);
  call(session, `mcp__oren__${tool}`, args, answer);
  return answer;
}

async function appId(session: Session): Promise<string> {
  const [app] = JSON.parse(await useOren(session, "app_list", {})).apps;
  return app.id;
}

const changeApp = async (session: Session, files: object): Promise<unknown> => useOren(session, "app_save", { id: await appId(session), files });

async function useApp(session: Session, action: string, input: object): Promise<void> {
  const day = dayOf(new Date());
  await useOren(session, "app_run", { id: await appId(session), action, input: { day, ...input } });
}

export async function perform(step: Step, session: Session): Promise<void> {
  const inFolder = (path: string) => join(session.folder, path);
  if ("say" in step) speak(session, "agent_message_chunk", step.say);
  else if ("tells" in step) await tell(session, step.tells);
  else if ("think" in step) speak(session, "agent_thought_chunk", step.think);
  else if ("waits" in step) await Bun.sleep(step.waits);
  else if ("read" in step) call(session, "Read", { file_path: inFolder(step.read) }, "ok");
  else if ("search" in step) call(session, "Grep", { pattern: step.search }, step.finds);
  else if ("run" in step) call(session, "Bash", { command: step.run }, step.prints);
  else if ("edit" in step) {
    await change(inFolder(step.edit), step.from, step.to);
    call(session, "Edit", { file_path: inFolder(step.edit), old_string: step.from, new_string: step.to }, "ok");
  } else if ("write" in step) {
    await Bun.write(inFolder(step.write), step.text);
    call(session, "Write", { file_path: inFolder(step.write), content: step.text }, "ok");
  } else if ("mayI" in step) await askPermission(session, step.mayI);
  else if ("ask" in step) await askChoice(session, step.ask, step.choices);
  else if ("oren" in step) await useOren(session, step.oren, step.with);
  else if ("usesApp" in step) await useApp(session, step.usesApp, step.today);
  else if ("changesApp" in step) await changeApp(session, step.changesApp);
  else if ("hitsLimitFor" in step) throw new TurnFailure("Usage limit reached", QUOTA_EXCEEDED, { resetsAt: new Date(Date.now() + step.hitsLimitFor * MINUTE_MS).toISOString() });
  else if ("fails" in step) throw new TurnFailure(step.fails);
  else {
    begin(session, "Bash", { command: step.busyWith });
    await never();
  }
}
