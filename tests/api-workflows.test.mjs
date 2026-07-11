import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";

process.env.DATABASE_PATH = join(tmpdir(), `testops-api-${process.pid}-${Date.now()}.db`);
process.env.TESTOPS_INGEST_TOKEN = "test-secret-token";

const projectsRoute = await import("../app/api/projects/route.ts");
const projectRoute = await import("../app/api/projects/[id]/route.ts");
const runsRoute = await import("../app/api/runs/route.ts");
const runRoute = await import("../app/api/runs/[id]/route.ts");
const bugsRoute = await import("../app/api/bugs/route.ts");
const bugRoute = await import("../app/api/bugs/[id]/route.ts");
const ingestRoute = await import("../app/api/ingest/playwright/route.ts");

function jsonRequest(url, method, body, headers = {}) {
  return new Request(url, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

test("supports the project, run, bug, and authenticated ingestion workflow", async () => {
  const initialProjects = await projectsRoute.GET();
  assert.equal(initialProjects.status, 200);
  assert.equal((await initialProjects.json()).projects[0].id, "wenxuan-web");

  const createdProjectResponse = await projectsRoute.POST(jsonRequest("http://localhost/api/projects", "POST", {
    name: "Storefront",
    environment: "QA",
  }));
  assert.equal(createdProjectResponse.status, 201);
  const createdProject = (await createdProjectResponse.json()).project;
  assert.equal(createdProject.name, "Storefront");

  const updatedProjectResponse = await projectRoute.PATCH(
    jsonRequest(`http://localhost/api/projects/${createdProject.id}`, "PATCH", { name: "Storefront Web", environment: "Staging" }),
    { params: Promise.resolve({ id: createdProject.id }) },
  );
  assert.equal(updatedProjectResponse.status, 200);
  assert.equal((await updatedProjectResponse.json()).project.environment, "Staging");

  const run = {
    key: "api-run-1",
    id: "#api-1",
    branch: "feature/api",
    commit: "exercise API workflow",
    status: "Failed",
    passed: 2,
    failed: 1,
    skipped: 0,
    duration: "1s",
    durationMs: 900,
    time: "Just now",
    startedAt: "2026-07-11T10:00:00.000Z",
    browser: "chromium",
    imported: true,
    sourceFile: "api-report.json",
    failures: [{ name: "checkout › rejects card", path: "checkout.spec.ts", message: "Card error missing", retried: false }],
    flakyTests: [],
  };
  const savedRun = await runsRoute.POST(jsonRequest("http://localhost/api/runs", "POST", { projectId: createdProject.id, run }));
  assert.equal(savedRun.status, 201);

  const createdBugResponse = await bugsRoute.POST(jsonRequest("http://localhost/api/bugs", "POST", {
    projectId: createdProject.id,
    runKey: run.key,
    title: run.failures[0].name,
    priority: "Critical",
    error: run.failures[0].message,
    file: run.failures[0].path,
  }));
  assert.equal(createdBugResponse.status, 201);
  const bug = (await createdBugResponse.json()).bug;
  assert.equal(bug.priority, "Critical");

  const updatedBugResponse = await bugRoute.PATCH(
    jsonRequest(`http://localhost/api/bugs/${bug.id}`, "PATCH", { status: "Resolved" }),
    { params: Promise.resolve({ id: bug.id }) },
  );
  assert.equal(updatedBugResponse.status, 200);

  const unauthorized = await ingestRoute.POST(jsonRequest(
    `http://localhost/api/ingest/playwright?projectId=${createdProject.id}`,
    "POST",
    { suites: [] },
    { authorization: "Bearer wrong-token" },
  ));
  assert.equal(unauthorized.status, 401);

  const report = {
    config: { metadata: { branch: "main", commit: "ci ingestion" }, projects: [{ name: "chromium" }] },
    suites: [{ title: "smoke", file: "smoke.spec.ts", specs: [{ title: "loads", tests: [{ projectName: "chromium", results: [{ status: "passed", duration: 25 }] }] }] }],
    stats: { startTime: "2026-07-11T10:05:00.000Z", duration: 25 },
  };
  const ingested = await ingestRoute.POST(jsonRequest(
    `http://localhost/api/ingest/playwright?projectId=${createdProject.id}`,
    "POST",
    report,
    { authorization: "Bearer test-secret-token" },
  ));
  assert.equal(ingested.status, 201);
  assert.equal((await ingested.json()).run.status, "Passed");

  const deletedRun = await runRoute.DELETE(
    new Request(`http://localhost/api/runs/${run.key}`, { method: "DELETE" }),
    { params: Promise.resolve({ id: run.key }) },
  );
  assert.equal(deletedRun.status, 200);

  const bugsAfterCascade = await bugsRoute.GET(new Request(`http://localhost/api/bugs?projectId=${createdProject.id}`));
  assert.deepEqual((await bugsAfterCascade.json()).bugs, []);
});

