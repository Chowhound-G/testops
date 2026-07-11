<div align="center">
  <img src="./docs/assets/testops-cover.png" alt="TestOps — Automated Testing Intelligence" width="100%" />

  # TestOps

  **A full-stack TestOps workspace for Playwright reports, CI ingestion, failure analysis, flaky-test tracking, and bug management.**

  [![Next.js](https://img.shields.io/badge/Next.js-16-111111?logo=nextdotjs)](https://nextjs.org/)
  [![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Playwright](https://img.shields.io/badge/Playwright-JSON%20reports-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/)
  [![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-003B57?logo=sqlite&logoColor=white)](https://github.com/WiseLibs/better-sqlite3)
  [![License: MIT](https://img.shields.io/badge/License-MIT-C8F04B.svg)](./LICENSE)
</div>

## Overview

TestOps turns Playwright JSON reports into an operational quality workspace. Upload reports manually while developing, or send every CI run through the authenticated ingestion endpoint. TestOps stores project histories, calculates quality metrics, surfaces unstable tests, and converts failures into trackable bugs.

The application is a self-hostable Next.js service backed by a local SQLite database (via `better-sqlite3`) and a responsive web interface.

## Features

- **Project workspaces** — create projects, switch histories, and edit project settings.
- **Playwright JSON imports** — parse suites, tests, browsers, retries, durations, errors, branches, and commits.
- **GitHub Actions ingestion** — submit reports automatically with a bearer-token-protected endpoint.
- **Test-run analytics** — pass rate, failures, execution duration, browser coverage, and historical trends.
- **Failure investigation** — inspect assertion messages, file paths, source runs, and result counts.
- **Flaky-test detection** — identify tests that fail before passing on retry.
- **Bug management** — create bugs from failures, set priority, move status, and link back to the source run.
- **Quality alerts** — surface failed runs, flaky tests, and unresolved bugs from the notification center.
- **Run exports** — download a complete JSON snapshot of any run and all captured failure details.
- **Durable storage** — SQLite-backed projects, runs, failures, flaky tests, and bugs.
- **Device fallback** — manual imports fall back to browser storage if the database is unavailable.
- **Built-in documentation** — visit `/docs` for setup, CI, API, and troubleshooting guidance.
- **Open-source licensing** — use and extend TestOps under the permissive MIT License.

## Application Views

| View | Purpose |
| --- | --- |
| Overview | Quality signals, metrics, trend charts, latest runs, bugs, and unstable tests |
| Projects | Create and switch isolated project workspaces |
| Test Runs | Search and inspect manual or CI executions |
| Flaky Tests | Rank recurring and retry-based instability |
| Bugs | Track failure-derived defects by priority and status |
| Integrations | Configure GitHub Actions report delivery |
| Settings | Edit the active project and review its ingestion configuration |
| Documentation | Learn the manual, CI, and API workflows |

## Technology

- Next.js 16 and React 19
- TypeScript 5
- Tailwind CSS 4 plus project-specific CSS
- Node.js runtime (no serverless platform required)
- SQLite via `better-sqlite3`
- Drizzle ORM and Drizzle Kit migrations
- Playwright JSON report format
- Lucide React icons
- Node.js test runner and ESLint

## Architecture

```mermaid
flowchart LR
    P[Playwright] --> J[JSON report]
    J --> U[Manual upload]
    J --> G[GitHub Actions]
    G -->|Bearer token| I[Ingestion API]
    U --> R[Report parser]
    I --> R
    R --> D[(SQLite)]
    D --> A[Analytics dashboard]
    D --> F[Failure and flaky analysis]
    F --> B[Bug management]
```

## Getting Started

### Requirements

- Node.js `>=22.13.0`
- npm

### Install and run

```bash
git clone <your-repository-url>
cd TestOps
npm install
npm run dev
```

Open [http://localhost:3000/testops](http://localhost:3000/testops).

The first API request initializes the SQLite database (at `./data/testops.db` by default) and seeds the default `Wenxuan Web` workspace.

### Deploy with Docker

The repository ships with a multi-stage `Dockerfile` and a `docker-compose.yml`.

```bash
# 1. Configure the required ingestion token
cp .env.example .env

# 2. Build and start
docker compose up -d --build
```

The service listens at `http://localhost:3000/testops`. The SQLite database is persisted to `./data/testops.db` via the mounted volume, so data survives container rebuilds.

## Configure Playwright

Add the JSON reporter to `playwright.config.ts`:

```ts
import { defineConfig } from '@playwright/test'

export default defineConfig({
  reporter: [
    ['html'],
    ['json', { outputFile: 'playwright-report.json' }],
  ],
})
```

Run the tests:

```bash
npx playwright test
```

You can now choose **Upload report** in TestOps and select `playwright-report.json`.

## GitHub Actions Integration

TestOps exposes the following endpoint:

```text
POST /api/ingest/playwright?projectId=<project-id>
```

Add these repository settings in GitHub:

- Secret: `TESTOPS_TOKEN`
- Variable: `TESTOPS_URL`

Then add this step after the Playwright test step:

```yaml
- name: Send results to TestOps
  if: always()
  run: |
    curl --fail-with-body \
      --request POST \
      --header "Authorization: Bearer ${{ secrets.TESTOPS_TOKEN }}" \
      --header "Content-Type: application/json" \
      --data-binary @playwright-report.json \
      "${{ vars.TESTOPS_URL }}/api/ingest/playwright?projectId=wenxuan-web"
```

Local development accepts `testops-local-token`. Production deployments must define a private `TESTOPS_INGEST_TOKEN`.

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `TESTOPS_INGEST_TOKEN` | `testops-local-token` on localhost only | Bearer token required by the CI ingestion endpoint; required for Docker and production |
| `DATABASE_PATH` | `./data/testops.db` | SQLite database file path (set to `/data/testops.db` in Docker) |

Create `.env.local` when you need to override runtime configuration:

```bash
TESTOPS_INGEST_TOKEN=replace-with-a-long-random-token
DATABASE_PATH=/var/lib/testops/testops.db
```

Environment files are ignored by Git and must never be committed.

## Database and Migrations

Schema definitions live in `db/schema.ts`. Tables are created automatically on first request via `ensureTestOpsSchema()` in `db/runtime.ts`. After changing the schema, generate a migration:

```bash
npm run db:generate
```

Generated SQL is stored under `drizzle/`.

## Useful Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Create the production build |
| `npm run lint` | Run ESLint |
| `npm test` | Build the application and run automated tests |
| `npm run db:generate` | Generate Drizzle SQL migrations |

## Project Structure

```text
app/
  api/                 Projects, runs, bugs, and CI ingestion endpoints
  docs/                In-application documentation page
  lib/                 Shared report and bug types
  page.tsx             Main TestOps workspace
db/
  runtime.ts           SQLite initialization and access (better-sqlite3)
  schema.ts            Drizzle schema
  runs.ts              Test-run persistence helper
docs/
  assets/              Repository cover and documentation assets
  github-actions.md    CI integration guide
drizzle/               Generated database migrations
tests/                 Parser and application contract tests
Dockerfile             Multi-stage production build
docker-compose.yml     One-command deployment with persistent volume
```

## Current Status

TestOps is a functional local MVP. The core workflow—collect, store, analyze, investigate, and track—is complete.

Planned improvements:

- Authentication and project-level permissions
- Screenshot, video, and Playwright trace storage
- Direct GitHub repository connection
- Notifications and alert rules
- Production deployment and access controls
- Expanded end-to-end test coverage

## Security Notes

- Never expose `TESTOPS_INGEST_TOKEN` in client code or commit it to Git.
- CI submissions must use the `Authorization: Bearer ...` header.
- The local token (`testops-local-token`) is for development only — set a long random `TESTOPS_INGEST_TOKEN` in production.
- Validate project membership before exposing the service to multiple users.

## Documentation

Run the app and visit [http://localhost:3000/testops/docs](http://localhost:3000/testops/docs), or read [the GitHub Actions guide](./docs/github-actions.md).

## License

TestOps is open-source software licensed under the [MIT License](./LICENSE). You may use, copy, modify, merge, publish, and distribute it subject to the license terms.
