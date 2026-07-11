import { DEFAULT_PROJECT_ID, ensureTestOpsSchema } from "../../../db/runtime";
import type { BugRecord } from "../../lib/bug";

const selectBugs = `SELECT bugs.id, bugs.project_id AS projectId, bugs.run_key AS runKey,
  test_runs.display_id AS runId, bugs.title, bugs.status, bugs.priority, bugs.error, bugs.file,
  bugs.created_at AS createdAt, bugs.updated_at AS updatedAt
  FROM bugs JOIN test_runs ON test_runs.key = bugs.run_key`;

export async function GET(request: Request) {
  try {
    const projectId = new URL(request.url).searchParams.get("projectId") || DEFAULT_PROJECT_ID;
    const db = await ensureTestOpsSchema();
    const result = await db.prepare(`${selectBugs} WHERE bugs.project_id = ? ORDER BY bugs.created_at DESC`).bind(projectId).all<BugRecord>();
    return Response.json({ bugs: result.results });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to load bugs" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json() as {
      projectId?: string; runKey?: string; title?: string; priority?: BugRecord["priority"];
      error?: string; file?: string;
    };
    const projectId = payload.projectId || DEFAULT_PROJECT_ID;
    const runKey = payload.runKey?.trim();
    const title = payload.title?.trim();
    if (!runKey || !title) return Response.json({ error: "runKey and title are required" }, { status: 400 });
    const id = crypto.randomUUID();
    const db = await ensureTestOpsSchema();
    await db.prepare(`INSERT OR IGNORE INTO bugs
      (id, project_id, run_key, title, status, priority, error, file)
      VALUES (?, ?, ?, ?, 'Open', ?, ?, ?)`).bind(
      id, projectId, runKey, title, payload.priority || "High", payload.error || "", payload.file || "",
    ).run();
    const bug = await db.prepare(`${selectBugs} WHERE bugs.project_id = ? AND bugs.run_key = ? AND bugs.title = ? LIMIT 1`)
      .bind(projectId, runKey, title).first<BugRecord>();
    return Response.json({ bug }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to create bug" }, { status: 500 });
  }
}
