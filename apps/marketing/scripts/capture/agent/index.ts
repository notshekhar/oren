/** Stands in for every agent. It speaks ACP like they do, but its answers come from world/, and no model is asked anything. */
import { shiftClock } from "../clock.cjs";
import { turnFor } from "../world";
import { quotaOf } from "../world/plans";
import { OREN_SERVER, type McpServer } from "./oren";
import { perform, type Session, TurnFailure } from "./perform";
import { type Message, receive, write } from "./wire";

/** So the app draws each step as its own, in order. */
const BETWEEN_STEPS_MS = 25;

/** How full the context ring is: a thread that has been at it for a while. */
const CONTEXT = { used: 68_000, size: 200_000 };

const CAPABILITIES = { sessionCapabilities: { systemPrompt: {}, resume: {} }, quota: {} };

shiftClock(Number(process.env.CLOCK_SHIFT_MS ?? 0));
const sessions = new Map<string, Session>();

function openSession({ id: requestId, params }: Message): void {
  const id: string = params.sessionId ?? crypto.randomUUID();
  const oren = (params.mcpServers as McpServer[] | undefined)?.find(({ name }) => name === OREN_SERVER);
  sessions.set(id, { id, folder: params.cwd, ...(oren && { oren }) });
  write({ id: requestId, result: { sessionId: id } });
}

async function prompt({ id, params }: Message): Promise<void> {
  const session = sessions.get(params.sessionId);
  const text = params.prompt.map((block: { text?: string }) => block.text ?? "").join("\n");
  const turn = turnFor(text);
  if (!session || !turn) throw new TurnFailure(`No script for: ${text.slice(0, 300)}`);
  write({ method: "session/update", params: { sessionId: session.id, update: { sessionUpdate: "usage_update", ...CONTEXT } } });
  for (const step of turn.steps) {
    await perform(step, session);
    await Bun.sleep(BETWEEN_STEPS_MS);
  }
  write({ id, result: { stopReason: "end_turn" } });
}

function fail(id: number | undefined, error: unknown): void {
  const { code, data } = error instanceof TurnFailure ? error : { code: -32000, data: undefined };
  write({ id, error: { code, message: error instanceof Error ? error.message : String(error), ...(data && { data }) } });
}

function answer(message: Message): void {
  const { id, method } = message;
  if (!method) receive(message);
  else if (method === "initialize") write({ id, result: { protocolVersion: 1, agentCapabilities: CAPABILITIES, authMethods: [] } });
  else if (method === "session/new" || method === "session/resume") openSession(message);
  else if (method === "session/prompt") prompt(message).catch((error) => fail(id, error));
  else if (method === "quota/status") write({ id, result: { pools: quotaOf(process.env.AGENT_ID ?? "") } });
  else if (id !== undefined) write({ id, result: {} });
}

for await (const line of console) if (line.trim()) answer(JSON.parse(line) as Message);
