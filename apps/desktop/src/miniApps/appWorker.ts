/**
 * The process that runs one mini app (appProcess.ts starts it): the app's code
 * in its box (guest.ts), next to its database. In a process of its own, a
 * slow query or a full memory is the app's problem and not oren's.
 */
import { randomUUID } from "node:crypto";

import { AppDatabase } from "./appDatabase.js";
import type { AppAction } from "./appCode.js";
import { Guest, GuestError } from "./guest.js";

export type AppRequest = { readonly id: number } & (
  | { readonly kind: "open"; readonly modules: Readonly<Record<string, string>>; readonly database: string; readonly isNewCode: boolean; readonly timeoutMs: number }
  | { readonly kind: "call"; readonly action: string; readonly input: string }
);

/** An action's answer, as JSON, and whether it wrote anything. */
export interface ActionAnswer {
  readonly answer: string;
  readonly wrote: boolean;
}

export type AppReply =
  | { readonly id: number; readonly value: unknown }
  | { readonly id: number; readonly error: string; readonly where: string }
  | { readonly log: string; readonly level: string };

const say = (reply: AppReply) => void process.send!(reply);

let running: { readonly guest: Guest; readonly database: AppDatabase } | undefined;

async function open({ modules, database: file, isNewCode, timeoutMs }: Extract<AppRequest, { kind: "open" }>): Promise<readonly AppAction[]> {
  const database = new AppDatabase(file);
  const guest = await Guest.start(
    { sql: (request) => database.answer(request), log: (level, text) => say({ log: text, level }), uuid: randomUUID },
    timeoutMs,
  );
  const { schema, actions } = guest.open(modules);
  database.transaction(() => database.migrate(schema, { isOlder: !isNewCode }));
  running = { guest, database };
  return actions;
}

function call({ action, input }: Extract<AppRequest, { kind: "call" }>): ActionAnswer {
  if (!running) throw new Error("The app isn't open.");
  const { guest, database } = running;
  const before = database.writes;
  const answer = database.transaction(() => guest.call(action, input));
  return { answer, wrote: database.writes > before };
}

process.on("message", async (request: AppRequest) => {
  try {
    say({ id: request.id, value: request.kind === "open" ? await open(request) : call(request) });
  } catch (error) {
    say({ id: request.id, error: (error as Error).message, where: error instanceof GuestError ? error.where : "" });
  }
});
// Closed by oren, or oren is gone.
process.on("disconnect", () => {
  running?.database.close();
  process.exit();
});
