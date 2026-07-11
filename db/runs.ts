import type { TestRun } from "../app/lib/playwright-report";
import { ensureTestOpsSchema } from "./runtime";

export async function saveTestRun(projectId: string, run: TestRun) {
  const db = await ensureTestOpsSchema();
  await db.prepare(`INSERT OR REPLACE INTO test_runs
    (key, project_id, display_id, branch, commit_message, status, passed, failed, skipped, duration_ms,
     started_at, browser, source_file, failures_json, flaky_tests_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(
    run.key, projectId, run.id, run.branch, run.commit, run.status, run.passed, run.failed, run.skipped,
    run.durationMs, run.startedAt, run.browser, run.sourceFile ?? null,
    JSON.stringify(run.failures), JSON.stringify(run.flakyTests),
  ).run();
}

