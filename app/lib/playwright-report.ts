export type TestFailure = {
  name: string;
  path: string;
  message: string;
  retried: boolean;
};

export type TestRun = {
  key: string;
  id: string;
  branch: string;
  commit: string;
  status: "Passed" | "Failed";
  passed: number;
  failed: number;
  skipped: number;
  duration: string;
  durationMs: number;
  time: string;
  startedAt: string;
  browser: string;
  imported: boolean;
  sourceFile?: string;
  failures: TestFailure[];
  flakyTests: string[];
};

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function records(value: unknown): JsonRecord[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function number(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function formatDuration(milliseconds: number): string {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return minutes > 0 ? `${minutes}m ${remainingSeconds.toString().padStart(2, "0")}s` : `${remainingSeconds}s`;
}

function firstError(result: JsonRecord): string {
  const directError = isRecord(result.error) ? text(result.error.message) : "";
  if (directError) return directError;
  const error = records(result.errors)[0];
  return error ? text(error.message, "Test failed without an error message") : "Test failed without an error message";
}

function metadataValue(metadata: JsonRecord, keys: string[], fallback: string): string {
  for (const key of keys) {
    const value = text(metadata[key]);
    if (value) return value;
  }
  return fallback;
}

export function parsePlaywrightReport(input: unknown, sourceFile: string): TestRun {
  if (!isRecord(input)) throw new Error("This file does not contain a valid Playwright JSON report.");

  let passed = 0;
  let failed = 0;
  let skipped = 0;
  let resultDuration = 0;
  const failures: TestFailure[] = [];
  const flakyTests = new Set<string>();
  const projects = new Set<string>();

  function visitSuite(suite: JsonRecord, parentTitles: string[] = []) {
    const suiteTitle = text(suite.title);
    const titles = suiteTitle ? [...parentTitles, suiteTitle] : parentTitles;

    for (const spec of records(suite.specs)) {
      const specTitle = text(spec.title, "Untitled test");
      const fullTitle = [...titles, specTitle].filter(Boolean).join(" › ");
      const specPath = text(spec.file, text(suite.file, "Unknown test file"));

      for (const test of records(spec.tests)) {
        const projectName = text(test.projectName);
        if (projectName) projects.add(projectName);
        const attempts = records(test.results);
        const latest = attempts.at(-1);
        const latestStatus = latest ? text(latest.status, text(test.status, "unknown")) : text(test.status, "unknown");
        resultDuration += attempts.reduce((total, attempt) => total + number(attempt.duration), 0);

        const previouslyFailed = attempts.slice(0, -1).some((attempt) => {
          const status = text(attempt.status);
          return status !== "passed" && status !== "skipped";
        });

        if (latestStatus === "passed") {
          passed += 1;
          if (previouslyFailed) flakyTests.add(fullTitle);
        } else if (latestStatus === "skipped" || text(test.expectedStatus) === "skipped") {
          skipped += 1;
        } else {
          failed += 1;
          failures.push({
            name: fullTitle,
            path: specPath,
            message: latest ? firstError(latest) : "Test did not complete successfully",
            retried: attempts.length > 1,
          });
        }
      }
    }

    for (const child of records(suite.suites)) visitSuite(child, titles);
  }

  for (const suite of records(input.suites)) visitSuite(suite);

  const stats = isRecord(input.stats) ? input.stats : {};
  if (passed + failed + skipped === 0) {
    passed = number(stats.expected);
    failed = number(stats.unexpected);
    skipped = number(stats.skipped);
  }

  const total = passed + failed + skipped;
  if (total === 0) throw new Error("No test results were found. Export the report with Playwright's JSON reporter.");

  const config = isRecord(input.config) ? input.config : {};
  const metadata = isRecord(config.metadata) ? config.metadata : {};
  const configuredProjects = records(config.projects).map((project) => text(project.name)).filter(Boolean);
  const durationMs = number(stats.duration, resultDuration);
  const startedAt = text(stats.startTime, new Date().toISOString());
  const createdAt = Number.isNaN(Date.parse(startedAt)) ? new Date() : new Date(startedAt);
  const idSeed = createdAt.getTime().toString().slice(-6);

  return {
    key: `${createdAt.getTime()}-${sourceFile}`,
    id: `#${idSeed}`,
    branch: metadataValue(metadata, ["branch", "gitBranch", "GITHUB_REF_NAME"], "local"),
    commit: metadataValue(metadata, ["commit", "revision", "gitCommit", "GITHUB_SHA"], sourceFile.replace(/\.json$/i, "")),
    status: failed > 0 ? "Failed" : "Passed",
    passed,
    failed,
    skipped,
    duration: formatDuration(durationMs),
    durationMs,
    time: "Just now",
    startedAt: createdAt.toISOString(),
    browser: [...projects, ...configuredProjects].filter((value, index, all) => all.indexOf(value) === index).join(", ") || "Playwright",
    imported: true,
    sourceFile,
    failures,
    flakyTests: [...flakyTests],
  };
}
