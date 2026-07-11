import assert from "node:assert/strict";
import test from "node:test";
import { parsePlaywrightReport } from "../app/lib/playwright-report.ts";

const report = {
  config: {
    metadata: { branch: "feature/import", commit: "abc123" },
    projects: [{ name: "chromium" }],
  },
  suites: [{
    title: "checkout",
    file: "tests/checkout.spec.ts",
    specs: [
      { title: "completes payment", tests: [{ projectName: "chromium", results: [{ status: "passed", duration: 800 }] }] },
      { title: "rejects expired card", tests: [{ projectName: "chromium", results: [{ status: "failed", duration: 400, error: { message: "Card error was not visible" } }] }] },
      { title: "recovers after retry", tests: [{ projectName: "chromium", results: [{ status: "failed", duration: 300 }, { status: "passed", duration: 350 }] }] },
      { title: "mobile only", tests: [{ projectName: "chromium", expectedStatus: "skipped", results: [{ status: "skipped", duration: 0 }] }] },
    ],
  }],
  stats: { startTime: "2026-07-11T08:00:00.000Z", duration: 1850 },
};

test("parses Playwright JSON results, failures, retries, and metadata", () => {
  const run = parsePlaywrightReport(report, "report.json");
  assert.equal(run.status, "Failed");
  assert.equal(run.passed, 2);
  assert.equal(run.failed, 1);
  assert.equal(run.skipped, 1);
  assert.equal(run.branch, "feature/import");
  assert.equal(run.commit, "abc123");
  assert.equal(run.browser, "chromium");
  assert.equal(run.duration, "2s");
  assert.equal(run.failures[0].message, "Card error was not visible");
  assert.deepEqual(run.flakyTests, ["checkout › recovers after retry"]);
});

test("rejects JSON without test results", () => {
  assert.throws(() => parsePlaywrightReport({ suites: [] }, "empty.json"), /No test results were found/);
});
