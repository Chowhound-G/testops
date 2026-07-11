import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("keeps the TestOps dashboard, database, and CI ingestion workflow wired", async () => {
  const [page, layout, runtime, migration, bugMigration, ingestion, bugApi, projectApi, guide, docsPage, license, readme] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../db/runtime.ts", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0000_workable_magus.sql", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0001_windy_lily_hollister.sql", import.meta.url), "utf8"),
    readFile(new URL("../app/api/ingest/playwright/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/bugs/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/projects/[id]/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../docs/github-actions.md", import.meta.url), "utf8"),
    readFile(new URL("../app/docs/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../LICENSE", import.meta.url), "utf8"),
    readFile(new URL("../README.md", import.meta.url), "utf8"),
  ]);

  assert.match(layout, /TestOps — Automated testing workspace/);
  assert.match(page, /Upload report/);
  assert.match(page, /\/api\/projects/);
  assert.match(page, /\/api\/runs/);
  assert.match(page, /Database connected/);
  assert.match(runtime, /better-sqlite3/);
  assert.match(runtime, /CREATE TABLE IF NOT EXISTS projects/);
  assert.match(migration, /CREATE TABLE `projects`/);
  assert.match(migration, /CREATE TABLE `test_runs`/);
  assert.match(bugMigration, /CREATE TABLE `bugs`/);
  assert.match(bugApi, /INSERT OR IGNORE INTO bugs/);
  assert.match(page, /Bug management/);
  assert.match(page, /createBugFromRun/);
  assert.match(page, /projects-view/);
  assert.match(page, /settings-view/);
  assert.match(page, /Flaky-test analysis/);
  assert.match(projectApi, /UPDATE projects SET name/);
  assert.match(page, /GitHub Actions ingestion/);
  assert.match(ingestion, /TESTOPS_INGEST_TOKEN/);
  assert.match(ingestion, /Invalid ingestion token/);
  assert.match(guide, /Send results to TestOps/);
  assert.match(page, /Documentation/);
  assert.match(docsPage, /Use TestOps with Playwright/);
  assert.match(docsPage, /Connect GitHub Actions/);
  assert.match(docsPage, /Troubleshooting/);
  assert.match(page, /Create a project/);
  assert.match(page, /Quality alerts/);
  assert.match(page, /Download full run report/);
  assert.match(license, /MIT License/);
  assert.match(readme, /License: MIT/);
  assert.doesNotMatch(page, /codex-preview|Your site is taking shape/);
});
