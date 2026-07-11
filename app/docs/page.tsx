import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Cloud,
  FileJson,
  FolderKanban,
  GitBranch,
  KeyRound,
  Search,
  Terminal,
  TestTubeDiagonal,
  Upload,
  Workflow,
} from "lucide-react";
import "./docs.css";

export const metadata: Metadata = {
  title: "Documentation — TestOps",
  description: "Learn how to import Playwright reports and connect GitHub Actions to TestOps.",
};

const sections = [
  ["getting-started", "Getting started"],
  ["manual-upload", "Manual report upload"],
  ["github-actions", "GitHub Actions"],
  ["projects", "Projects"],
  ["failures", "Failure analysis"],
  ["api", "Ingestion API"],
  ["troubleshooting", "Troubleshooting"],
];

export default function DocumentationPage() {
  return (
    <div className="docs-shell">
      <aside className="docs-sidebar">
        <Link className="docs-brand" href="/"><span><TestTubeDiagonal size={19} /></span>Test<strong>Ops</strong></Link>
        <div className="docs-label"><BookOpen size={14} /> Documentation</div>
        <nav aria-label="Documentation sections">
          {sections.map(([id, label]) => <a href={`#${id}`} key={id}>{label}</a>)}
        </nav>
        <Link className="back-dashboard" href="/"><ArrowLeft size={15} /> Back to dashboard</Link>
      </aside>

      <main className="docs-main">
        <header className="docs-header">
          <div><p>TESTOPS GUIDE</p><h1>Use TestOps with Playwright</h1><span>Import test results, investigate failures, and automate reporting from CI.</span></div>
          <span className="docs-version">Local MVP · v0.1</span>
        </header>

        <section className="docs-intro">
          <div className="intro-icon"><Workflow size={22} /></div>
          <div><strong>Two ways to send results</strong><p>Upload a JSON report manually while exploring TestOps, then connect GitHub Actions when you are ready to automate every run.</p></div>
        </section>

        <article className="docs-content">
          <section id="getting-started">
            <p className="section-kicker">01 · START HERE</p>
            <h2>Getting started</h2>
            <p>TestOps accepts reports created by Playwright&apos;s JSON reporter. You can upload a report from your computer or send it through the authenticated CI endpoint.</p>
            <div className="step-grid">
              <div><span><FolderKanban size={18} /></span><strong>1. Choose a project</strong><p>Use the workspace selector in the left navigation. Create another project when you need separate histories.</p></div>
              <div><span><FileJson size={18} /></span><strong>2. Produce JSON</strong><p>Enable Playwright&apos;s JSON reporter and run your existing test suite.</p></div>
              <div><span><Search size={18} /></span><strong>3. Review results</strong><p>Inspect pass rate, duration, failures, retry history, and unstable tests.</p></div>
            </div>
            <h3>Configure Playwright</h3>
            <pre><code>{`// playwright.config.ts
import { defineConfig } from '@playwright/test'

export default defineConfig({
  reporter: [
    ['html'],
    ['json', { outputFile: 'playwright-report.json' }],
  ],
})`}</code></pre>
          </section>

          <section id="manual-upload">
            <p className="section-kicker">02 · LOCAL WORKFLOW</p>
            <h2>Upload a report manually</h2>
            <ol className="numbered-steps">
              <li><span>1</span><div><strong>Run your Playwright tests</strong><p>Confirm that <code>playwright-report.json</code> is created in your project.</p></div></li>
              <li><span>2</span><div><strong>Select the destination project</strong><p>Open the TestOps workspace menu and choose where the run belongs.</p></div></li>
              <li><span>3</span><div><strong>Click Upload report</strong><p>Select the JSON file. TestOps validates and stores the parsed test results.</p></div></li>
              <li><span>4</span><div><strong>Inspect the new run</strong><p>The latest status, metrics, chart, failure list, and recent-runs table update automatically.</p></div></li>
            </ol>
            <div className="note"><Upload size={17} /><p><strong>Supported now:</strong> test status, project/browser name, duration, retries, failure messages, branch and commit metadata.</p></div>
          </section>

          <section id="github-actions">
            <p className="section-kicker">03 · AUTOMATION</p>
            <h2>Connect GitHub Actions</h2>
            <p>Add the JSON reporter, store a token as a GitHub Actions secret, and submit the report with an <code>always()</code> step so failed runs are recorded too.</p>
            <div className="requirement-row">
              <span><KeyRound size={17} /><strong>Secret</strong><code>TESTOPS_TOKEN</code></span>
              <span><Cloud size={17} /><strong>Variable</strong><code>TESTOPS_URL</code></span>
              <span><GitBranch size={17} /><strong>Project</strong><code>wenxuan-web</code></span>
            </div>
            <pre><code>{`- name: Run Playwright tests
  run: npx playwright test

- name: Send results to TestOps
  if: always()
  run: |
    curl --fail-with-body \\
      --request POST \\
      --header "Authorization: Bearer \${{ secrets.TESTOPS_TOKEN }}" \\
      --header "Content-Type: application/json" \\
      --data-binary @playwright-report.json \\
      "\${{ vars.TESTOPS_URL }}/api/ingest/playwright?projectId=wenxuan-web"`}</code></pre>
            <div className="note warning"><KeyRound size={17} /><p>The local preview accepts <code>testops-local-token</code>. A hosted deployment must define a private <code>TESTOPS_INGEST_TOKEN</code>.</p></div>
          </section>

          <section id="projects">
            <p className="section-kicker">04 · ORGANIZATION</p>
            <h2>Manage projects</h2>
            <p>Each project maintains its own stored CI runs. Use the workspace selector to switch projects or create a new one. The active project ID is included in the ingestion URL.</p>
            <div className="project-example"><span>W</span><div><strong>Wenxuan Web</strong><small>Project ID: wenxuan-web</small></div><CheckCircle2 size={18} /></div>
          </section>

          <section id="failures">
            <p className="section-kicker">05 · INVESTIGATION</p>
            <h2>Investigate failures</h2>
            <p>Select any row in Recent test runs to open its details. Failed runs show the first captured assertion message, file path, result counts, browser, branch, and duration.</p>
            <ul className="check-list">
              <li><CheckCircle2 size={16} /> Search runs by ID, branch, commit, status, or browser.</li>
              <li><CheckCircle2 size={16} /> Compare pass rates across recent runs.</li>
              <li><CheckCircle2 size={16} /> Detect tests that failed before passing on retry.</li>
              <li><CheckCircle2 size={16} /> Delete imported or CI-created runs when they are no longer needed.</li>
            </ul>
          </section>

          <section id="api">
            <p className="section-kicker">06 · REFERENCE</p>
            <h2>Ingestion API</h2>
            <div className="api-line"><span>POST</span><code>/api/ingest/playwright?projectId=&lt;project-id&gt;</code></div>
            <table className="docs-table"><thead><tr><th>Item</th><th>Value</th></tr></thead><tbody>
              <tr><td>Authorization</td><td><code>Bearer &lt;TESTOPS_INGEST_TOKEN&gt;</code></td></tr>
              <tr><td>Content type</td><td><code>application/json</code></td></tr>
              <tr><td>Request body</td><td>Raw Playwright JSON report</td></tr>
              <tr><td>Success</td><td><code>201 Created</code></td></tr>
              <tr><td>Invalid token</td><td><code>401 Unauthorized</code></td></tr>
            </tbody></table>
          </section>

          <section id="troubleshooting">
            <p className="section-kicker">07 · HELP</p>
            <h2>Troubleshooting</h2>
            <div className="faq-list">
              <details><summary>The report contains no tests</summary><p>Confirm that the JSON reporter is enabled and that Playwright completed far enough to write the report file.</p></details>
              <details><summary>The ingestion endpoint returns 401</summary><p>Verify that the Authorization header uses <code>Bearer</code> followed by the same token configured in TestOps.</p></details>
              <details><summary>A GitHub Actions run is missing</summary><p>Use <code>if: always()</code> on the upload step and check that the report path matches <code>playwright-report.json</code>.</p></details>
              <details><summary>The dashboard shows old content</summary><p>Reload the localhost page after the development server restarts. Imported database runs load shortly after the initial interface appears.</p></details>
            </div>
          </section>
        </article>

        <footer className="docs-footer"><Terminal size={15} /> TestOps local documentation · <Link href="/">Return to dashboard</Link></footer>
      </main>
    </div>
  );
}

