import { DEFAULT_PROJECT_ID, ensureTestOpsSchema } from "../../../db/runtime";
import { saveTestRun } from "../../../db/runs";
import type { TestRun } from "../../lib/playwright-report";

type RunRow = {
  key: string;
  displayId: string;
  branch: string;
  commitMessage: string;
  status: "Passed" | "Failed";
  passed: number;
  failed: number;
  skipped: number;
  durationMs: number;
  startedAt: string;
  browser: string;
  sourceFile: string | null;
  failuresJson: string;
  flakyTestsJson: string;
};

function formatDuration(milliseconds: number) {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes ? `${minutes}m ${rest.toString().padStart(2, "0")}s` : `${rest}s`;
}

function rowToRun(row: RunRow): TestRun {
  return {
    key: row.key,
    id: row.displayId,
    branch: row.branch,
    commit: row.commitMessage,
    status: row.status,
    passed: row.passed,
    failed: row.failed,
    skipped: row.skipped,
    durationMs: row.durationMs,
    duration: formatDuration(row.durationMs),
    startedAt: row.startedAt,
    time: "Saved run",
    browser: row.browser,
    imported: true,
    sourceFile: row.sourceFile ?? undefined,
    failures: JSON.parse(row.failuresJson),
    flakyTests: JSON.parse(row.flakyTestsJson),
  };
}

export async function GET(request: Request) {
  try {
    const projectId = new URL(request.url).searchParams.get("projectId") || DEFAULT_PROJECT_ID;
    const db = await ensureTestOpsSchema();
    const result = await db.prepare(`SELECT key, display_id AS displayId, branch, commit_message AS commitMessage,
      status, passed, failed, skipped, duration_ms AS durationMs, started_at AS startedAt,
      browser, source_file AS sourceFile, failures_json AS failuresJson, flaky_tests_json AS flakyTestsJson
      FROM test_runs WHERE project_id = ? ORDER BY started_at DESC, created_at DESC LIMIT 100`).bind(projectId).all<RunRow>();
    return Response.json({ runs: result.results.map(rowToRun) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to load test runs" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as { projectId?: string; run?: TestRun };
    const run = payload.run;
    if (!run?.key) return Response.json({ error: "A parsed test run is required" }, { status: 400 });
    const projectId = payload.projectId || DEFAULT_PROJECT_ID;
    await saveTestRun(projectId, run);
    return Response.json({ run }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to save test run" }, { status: 500 });
  }
}
