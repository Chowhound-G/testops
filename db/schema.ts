import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  environment: text("environment").notNull().default("Production"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const testRuns = sqliteTable("test_runs", {
  key: text("key").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  displayId: text("display_id").notNull(),
  branch: text("branch").notNull(),
  commit: text("commit_message").notNull(),
  status: text("status", { enum: ["Passed", "Failed"] }).notNull(),
  passed: integer("passed").notNull(),
  failed: integer("failed").notNull(),
  skipped: integer("skipped").notNull(),
  durationMs: integer("duration_ms").notNull(),
  startedAt: text("started_at").notNull(),
  browser: text("browser").notNull(),
  sourceFile: text("source_file"),
  failuresJson: text("failures_json").notNull().default("[]"),
  flakyTestsJson: text("flaky_tests_json").notNull().default("[]"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("test_runs_project_started_idx").on(table.projectId, table.startedAt),
]);

export const bugs = sqliteTable("bugs", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  runKey: text("run_key").notNull().references(() => testRuns.key, { onDelete: "cascade" }),
  title: text("title").notNull(),
  status: text("status", { enum: ["Open", "In Progress", "Resolved"] }).notNull().default("Open"),
  priority: text("priority", { enum: ["Low", "Medium", "High", "Critical"] }).notNull().default("High"),
  error: text("error").notNull().default(""),
  file: text("file").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("bugs_project_status_idx").on(table.projectId, table.status),
  uniqueIndex("bugs_run_title_unique").on(table.projectId, table.runKey, table.title),
]);
