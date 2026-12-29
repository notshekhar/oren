/** What an app's `server.ts` is to oren: the file, and what it says about itself when it starts. */

export const SERVER_FILE = "server.ts";

export interface AppAction {
  readonly name: string;
  readonly description: string;
  readonly input: Readonly<Record<string, unknown>>;
}

export interface AppDescription {
  /** SQL that each runs once in the data's life, in order. */
  readonly schema: readonly string[];
  readonly actions: readonly AppAction[];
}
