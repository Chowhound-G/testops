import Database from "better-sqlite3";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";

export const DEFAULT_PROJECT_ID = "wenxuan-web";

const DEFAULT_DATABASE_PATH = "./data/testops.db";

export type OneRowQueryResult<T> = { results: T[] };
export type RunQueryResult = { meta: { changes: number } };

/**
 * Minimal structural type for the better-sqlite3 statement methods we call.
 * The real instance carries heavier overloaded signatures that fight the
 * spread-arg call style used here, so we narrow to a simple contract.
 */
type BoundStatement = {
  bind(...values: unknown[]): void;
  run(): { changes: number };
  all(): unknown[];
  get(): unknown;
};

/**
 * Prepared wraps a better-sqlite3 statement and exposes the subset of the
 * Cloudflare D1 API that the application uses: bind → run / all / first.
 */
class Prepared {
  private statement: BoundStatement;

  constructor(db: Database.Database, sql: string) {
    this.statement = db.prepare(sql) as unknown as BoundStatement;
  }

  bind(...values: unknown[]) {
    this.statement.bind(...values);
    return this;
  }

  async run(): Promise<RunQueryResult> {
    const info = this.statement.run();
    return { meta: { changes: info.changes } };
  }

  async all<T = unknown>(): Promise<OneRowQueryResult<T>> {
    return { results: this.statement.all() as T[] };
  }

  async first<T = unknown>(): Promise<T | null> {
    return (this.statement.get() as T) ?? null;
  }
}

/**
 * DBWrapper mimics the Cloudflare D1 surface used by the API routes:
 * prepare(sql) → Prepared and batch([...]) for transactional execution.
 */
class DBWrapper {
  private db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  prepare(sql: string): Prepared {
    return new Prepared(this.db, sql);
  }

  async batch<T = unknown>(statements: Prepared[]): Promise<OneRowQueryResult<T>[]> {
    // D1's batch returns per-statement results, but the application only uses
    // batch for DDL + the default-project seed (write-only). Run them inside a
    // single transaction and return empty result sets to match the shape.
    this.db.transaction(() => {
      for (const statement of statements) {
        void statement.run();
      }
    })();
    return statements.map(() => ({ results: [] as T[] }));
  }
}

let cached: DBWrapper | null = null;

function openDatabase(): Database.Database {
  const path = process.env.DATABASE_PATH || DEFAULT_DATABASE_PATH;
  mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  return db;
}

export async function ensureTestOpsSchema(): Promise<DBWrapper> {
  if (cached) return cached;

  const db = openDatabase();
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      environment TEXT NOT NULL DEFAULT 'Production',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS test_runs (
      key TEXT PRIMARY KEY NOT NULL,
      project_id TEXT NOT NULL,
      display_id TEXT NOT NULL,
      branch TEXT NOT NULL,
      commit_message TEXT NOT NULL,
      status TEXT NOT NULL,
      passed INTEGER NOT NULL,
      failed INTEGER NOT NULL,
      skipped INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      started_at TEXT NOT NULL,
      browser TEXT NOT NULL,
      source_file TEXT,
      failures_json TEXT NOT NULL DEFAULT '[]',
      flaky_tests_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS test_runs_project_started_idx ON test_runs (project_id, started_at);
    CREATE TABLE IF NOT EXISTS bugs (
      id TEXT PRIMARY KEY NOT NULL,
      project_id TEXT NOT NULL,
      run_key TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      priority TEXT NOT NULL DEFAULT 'High',
      error TEXT NOT NULL DEFAULT '',
      file TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (run_key) REFERENCES test_runs(key) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS bugs_project_status_idx ON bugs (project_id, status);
    CREATE UNIQUE INDEX IF NOT EXISTS bugs_run_title_unique ON bugs (project_id, run_key, title);
  `);
  db.prepare("INSERT OR IGNORE INTO projects (id, name, environment) VALUES (?, ?, ?)")
    .run(DEFAULT_PROJECT_ID, "Wenxuan Web", "Production");

  cached = new DBWrapper(db);
  return cached;
}
