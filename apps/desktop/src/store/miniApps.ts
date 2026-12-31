/** Mini apps by name: what they are called and look like. Their code and data are files (miniApps/appFiles.ts). */
import type { DatabaseSync } from "node:sqlite";

import type { AppColor, AppIconName } from "@oren/genui/app";

export interface MiniAppFace {
  readonly name: string;
  readonly about: string;
  readonly icon: AppIconName;
  readonly color: AppColor;
}

export interface MiniAppRow extends MiniAppFace {
  readonly id: string;
  /** The thread that made it; null once that is deleted. */
  readonly sessionId: string | null;
  /** The folder of the project it was made in. */
  readonly project: string | null;
  readonly version: number;
  readonly createdAt: number;
  readonly updatedAt: number;
}

const COLUMNS = `id, session_id AS sessionId, project, name, about, icon, color, version, created_at AS createdAt, updated_at AS updatedAt`;

export class MiniApps {
  readonly #db: DatabaseSync;
  readonly #now: () => number;

  constructor(db: DatabaseSync, now: () => number = Date.now) {
    this.#db = db;
    this.#now = now;
  }

  get(id: string): MiniAppRow | null {
    return (this.#db.prepare(`SELECT ${COLUMNS} FROM apps WHERE id = ?`).get(id) as MiniAppRow | undefined) ?? null;
  }

  /** The last changed first. */
  list(): MiniAppRow[] {
    return this.#db.prepare(`SELECT ${COLUMNS} FROM apps ORDER BY updated_at DESC`).all() as unknown as MiniAppRow[];
  }

  delete(id: string): void {
    this.#db.prepare("DELETE FROM apps WHERE id = ?").run(id);
  }

  /** Adds an app to the thread's project, or puts a new version of one in place. */
  save(id: string, sessionId: string | null, { name, about, icon, color }: MiniAppFace): MiniAppRow {
    const at = this.#now();
    this.#db
      .prepare(
        `INSERT INTO apps (id, session_id, project, name, about, icon, color, version, created_at, updated_at) VALUES (?, ?, (SELECT cwd FROM sessions WHERE id = ?), ?, ?, ?, ?, 1, ?, ?)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, about = excluded.about, icon = excluded.icon, color = excluded.color,
           version = version + 1, updated_at = excluded.updated_at`,
      )
      .run(id, sessionId, sessionId, name, about, icon, color, at, at);
    return this.get(id)!;
  }
}
