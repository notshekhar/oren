/** An app's own database: one file, and nothing in SQL that reaches past it. */
import { DatabaseSync, constants } from "node:sqlite";

import { assertAllRead, isOtherFile } from "../databases/confined.js";

/** 1 GB in SQLite's usual 4 KB pages: an app that writes without end can't fill the disk. */
const MAX_PAGES = 262_144;
/** Far more than a page can show, and little enough to hand over. */
const MAX_ROWS = 50_000;
/** Which steps of the app's schema have run on this data. */
const STEPS_TABLE = "_oren_schema";
/** These put SQLite's own files into a folder of the statement's choosing. */
const FOLDER_PRAGMAS = new Set(["temp_store_directory", "data_store_directory"]);

type Value = string | number | null;
type QueryKind = "all" | "get" | "run";

export class AppDatabase {
  readonly #db: DatabaseSync;
  /** Transactions are oren's: an action is all done or not at all. */
  #ownStatement = false;

  constructor(file: string) {
    this.#db = new DatabaseSync(file);
    this.#db.exec(`PRAGMA max_page_count = ${MAX_PAGES}; CREATE TABLE IF NOT EXISTS ${STEPS_TABLE} (step INTEGER PRIMARY KEY, sql TEXT NOT NULL)`);
    this.#db.setAuthorizer((action, name) => (this.#allows(action, name) ? constants.SQLITE_OK : constants.SQLITE_DENY));
  }

  /** `work`'s writes, all of them or none. */
  transaction<T>(work: () => T): T {
    this.#control("BEGIN IMMEDIATE");
    try {
      const value = work();
      this.#control("COMMIT");
      return value;
    } catch (error) {
      if (this.#db.isTransaction) this.#control("ROLLBACK");
      throw error;
    }
  }

  /** Goes up with every row that is written. */
  get writes(): number {
    return (this.#db.prepare("SELECT total_changes() AS count").get() as { count: number }).count;
  }

  /**
   * Each step runs once in the data's life, in order. A step that has run
   * can't change after the fact: the data would not follow. `isOlder`: the
   * code may be from before the last steps, which then stay as they are.
   */
  migrate(steps: readonly string[], { isOlder }: { readonly isOlder: boolean }): void {
    const done = this.#db.prepare(`SELECT sql FROM ${STEPS_TABLE} ORDER BY step`).all() as { sql: string }[];
    const changed = done.findIndex(({ sql }, index) => (steps[index] === undefined ? !isOlder : squeezed(steps[index]) !== squeezed(sql)));
    if (changed >= 0) {
      throw new Error(
        `Step ${changed + 1} of schema has already run on the saved data, so it can't be changed or removed. ` +
          `It was:\n${done[changed]!.sql}\nPut it back, and add a new step at the end for what you want to change.`,
      );
    }
    for (const [index, sql] of steps.entries()) {
      if (index < done.length) continue;
      this.#db.exec(sql);
      this.#db.prepare(`INSERT INTO ${STEPS_TABLE} (step, sql) VALUES (?, ?)`).run(index + 1, sql);
    }
  }

  /** A query of the app's, as JSON in and out; what goes wrong is an answer too. */
  answer(request: string): string {
    try {
      const { kind, text, params } = JSON.parse(request) as { kind: QueryKind; text: string; params: unknown[] };
      return JSON.stringify({ value: this.#query(kind, text, params.map(bound)) });
    } catch (error) {
      return JSON.stringify({ error: (error as Error).message });
    }
  }

  close(): void {
    this.#db.close();
  }

  #query(kind: QueryKind, text: string, params: Value[]): unknown {
    const statement = this.#db.prepare(text);
    assertAllRead(text, statement.sourceSQL);
    if (kind === "run") {
      const { changes, lastInsertRowid } = statement.run(...params);
      return { changes: Number(changes), lastInsertRowid: Number(lastInsertRowid) };
    }
    if (kind === "get") return statement.get(...params) ?? null;
    const rows: unknown[] = [];
    for (const row of statement.iterate(...params)) {
      if (rows.push(row) > MAX_ROWS) throw new Error(`Over ${MAX_ROWS} rows. Add a LIMIT, or let SQL do the counting.`);
    }
    return rows;
  }

  #allows(action: number, name: string | null): boolean {
    if (action === constants.SQLITE_TRANSACTION) return this.#ownStatement;
    if (action === constants.SQLITE_PRAGMA) return !FOLDER_PRAGMAS.has((name ?? "").toLowerCase()) && name?.toLowerCase() !== "max_page_count";
    return !isOtherFile(action, name);
  }

  #control(statement: string): void {
    this.#ownStatement = true;
    try {
      this.#db.exec(statement);
    } finally {
      this.#ownStatement = false;
    }
  }
}

function bound(value: unknown): Value {
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value === null || value === undefined || typeof value === "string" || typeof value === "number") return value ?? null;
  throw new Error("A value for SQL is a string, a number, true, false or null. Put anything else in with JSON.stringify.");
}

function squeezed(sql: string): string {
  return sql.replace(/\s+/g, " ").trim();
}
