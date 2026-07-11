import { parsePlaywrightReport } from "../../../lib/playwright-report";
import { saveTestRun } from "../../../../db/runs";
import { DEFAULT_PROJECT_ID } from "../../../../db/runtime";

function expectedToken(request: Request) {
  const configured = process.env.TESTOPS_INGEST_TOKEN;
  const hostname = new URL(request.url).hostname;
  if (configured) return configured;
  return hostname === "localhost" || hostname === "127.0.0.1" ? "testops-local-token" : null;
}

export async function POST(request: Request) {
  try {
    const requiredToken = expectedToken(request);
    if (!requiredToken) {
      return Response.json({ error: "TESTOPS_INGEST_TOKEN is not configured" }, { status: 503 });
    }
    const authorization = request.headers.get("authorization");
    if (authorization !== `Bearer ${requiredToken}`) {
      return Response.json({ error: "Invalid ingestion token" }, { status: 401 });
    }

    const url = new URL(request.url);
    const projectId = url.searchParams.get("projectId") || DEFAULT_PROJECT_ID;
    const report = await request.json() as unknown;
    const run = parsePlaywrightReport(report, "github-actions-report.json");
    await saveTestRun(projectId, run);

    return Response.json({
      accepted: true,
      projectId,
      run: { id: run.id, status: run.status, passed: run.passed, failed: run.failed, skipped: run.skipped },
    }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Report ingestion failed" }, { status: 400 });
  }
}

