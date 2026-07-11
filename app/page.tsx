"use client";

import {
  ArrowRight,
  Bell,
  BookOpen,
  Bug,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleCheckBig,
  CircleX,
  Clock3,
  ExternalLink,
  FileCode2,
  FlaskConical,
  FolderKanban,
  Workflow,
  GitBranch,
  LayoutDashboard,
  Menu,
  MoreHorizontal,
  Copy,
  Search,
  Settings,
  TestTubeDiagonal,
  TriangleAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import type { BugRecord } from "./lib/bug";
import { formatDuration, parsePlaywrightReport, TestRun } from "./lib/playwright-report";

// Matches basePath in next.config.ts. Next.js applies this prefix to <Link>
// and static assets automatically, but raw fetch() and <a href> need it inline.
const BASE = "/testops";

type Project = { id: string; name: string; environment: string };

const defaultProject: Project = { id: "wenxuan-web", name: "Wenxuan Web", environment: "Production" };

const emptyRun: TestRun = {
  key: "empty", id: "—", branch: "—", commit: "No report imported", status: "Passed",
  passed: 0, failed: 0, skipped: 0, duration: "0s", durationMs: 0, time: "—",
  startedAt: "", browser: "—", imported: false, failures: [], flakyTests: [],
};

const sampleRuns: TestRun[] = [
  { key: "sample-125", id: "#125", branch: "main", commit: "fix checkout calculation", status: "Failed", passed: 42, failed: 3, skipped: 2, duration: "4m 22s", durationMs: 262000, time: "8 min ago", startedAt: "2026-07-11T07:52:00.000Z", browser: "Chromium", imported: false, flakyTests: ["Checkout payment flow"], failures: [{ name: "Checkout payment flow", path: "checkout/payment.spec.ts", message: "expect(locator).toBeVisible()\nLocator: getByText('Payment confirmed')\nExpected: visible · Received: hidden", retried: true }] },
  { key: "sample-124", id: "#124", branch: "main", commit: "update payment validation", status: "Passed", passed: 47, failed: 0, skipped: 0, duration: "3m 58s", durationMs: 238000, time: "2 hours ago", startedAt: "2026-07-11T06:00:00.000Z", browser: "Chromium", imported: false, failures: [], flakyTests: [] },
  { key: "sample-123", id: "#123", branch: "feature/search", commit: "add product suggestions", status: "Passed", passed: 45, failed: 0, skipped: 2, duration: "4m 05s", durationMs: 245000, time: "Yesterday", startedAt: "2026-07-10T10:00:00.000Z", browser: "Firefox", imported: false, failures: [], flakyTests: [] },
  { key: "sample-122", id: "#122", branch: "main", commit: "refactor cart store", status: "Failed", passed: 41, failed: 4, skipped: 2, duration: "5m 10s", durationMs: 310000, time: "Yesterday", startedAt: "2026-07-10T08:00:00.000Z", browser: "WebKit", imported: false, failures: [{ name: "Apply discount coupon", path: "cart/discount.spec.ts", message: "Expected discount total to equal ¥20", retried: false }], flakyTests: [] },
];

const navItems = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Projects", icon: FolderKanban },
  { label: "Test runs", icon: FlaskConical },
  { label: "Flaky tests", icon: TriangleAlert },
  { label: "Bugs", icon: Bug },
  { label: "Integrations", icon: Workflow, badge: "New" },
];

export default function Home() {
  const [activeNav, setActiveNav] = useState("Overview");
  const [projects, setProjects] = useState<Project[]>([defaultProject]);
  const [activeProjectId, setActiveProjectId] = useState(defaultProject.id);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [integrationOpen, setIntegrationOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [syncState, setSyncState] = useState<"loading" | "connected" | "local">("loading");
  const [period, setPeriod] = useState("7 days");
  const [query, setQuery] = useState("");
  const [runData, setRunData] = useState<TestRun[]>(sampleRuns);
  const [bugs, setBugs] = useState<BugRecord[]>([]);
  const [selectedRun, setSelectedRun] = useState<TestRun | null>(null);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [creatingProject, setCreatingProject] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState<"success" | "error">("success");

  useEffect(() => {
    let cancelled = false;
    async function loadWorkspace() {
      try {
        const projectResponse = await fetch(`${BASE}/api/projects`);
        if (!projectResponse.ok) throw new Error("Database unavailable");
        const projectPayload = await projectResponse.json() as { projects?: Project[] };
        if (!cancelled && projectPayload.projects?.length) setProjects(projectPayload.projects);

        const saved = window.localStorage.getItem("testops:imported-runs");
        if (saved) {
          const imported = JSON.parse(saved) as TestRun[];
          if (Array.isArray(imported) && imported.length) {
            const migrationResults = await Promise.all(imported.map((run) => fetch(`${BASE}/api/runs`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ projectId: defaultProject.id, run }),
            })));
            if (migrationResults.every((response) => response.ok)) window.localStorage.removeItem("testops:imported-runs");
          }
        }

        const [runResponse, bugResponse] = await Promise.all([
          fetch(`${BASE}/api/runs?projectId=${encodeURIComponent(activeProjectId)}`),
          fetch(`${BASE}/api/bugs?projectId=${encodeURIComponent(activeProjectId)}`),
        ]);
        if (!runResponse.ok || !bugResponse.ok) throw new Error("Workspace records unavailable");
        const runPayload = await runResponse.json() as { runs?: TestRun[] };
        const bugPayload = await bugResponse.json() as { bugs?: BugRecord[] };
        if (!cancelled) {
          const storedRuns = runPayload.runs ?? [];
          const missingSamples = sampleRuns.filter((sample) => !storedRuns.some((stored) => stored.key === sample.key));
          setRunData(activeProjectId === defaultProject.id ? [...storedRuns, ...missingSamples] : storedRuns);
          setBugs(bugPayload.bugs ?? []);
          setSyncState("connected");
        }
      } catch {
        if (cancelled) return;
        try {
          const saved = window.localStorage.getItem("testops:imported-runs");
          const imported = saved ? JSON.parse(saved) as TestRun[] : [];
          setRunData(Array.isArray(imported) ? [...imported, ...sampleRuns] : sampleRuns);
        } catch {
          setRunData(sampleRuns);
        }
        setSyncState("local");
        setBugs([]);
      }
    }
    void loadWorkspace();
    return () => { cancelled = true; };
  }, [activeProjectId]);

  const filteredRuns = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return runData;
    return runData.filter((run) =>
      [run.id, run.branch, run.commit, run.status, run.browser].some((value) =>
        value.toLowerCase().includes(needle),
      ),
    );
  }, [query, runData]);

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? defaultProject;
  const viewCopy: Record<string, { title: string; description: string }> = {
    Overview: { title: "Good morning, Guoxing", description: "Here’s how your test suite is performing today." },
    Projects: { title: "Projects", description: "Organize test histories, environments, and CI connections." },
    "Test runs": { title: "Test runs", description: "Search and inspect every manual and automated execution." },
    "Flaky tests": { title: "Flaky-test analysis", description: "Find unstable tests across recent executions." },
    Bugs: { title: "Bug management", description: "Track defects created directly from automated failures." },
    Integrations: { title: "Integrations", description: "Connect CI pipelines and automate result ingestion." },
    Settings: { title: "Project settings", description: "Update the active project and review its configuration." },
  };
  const currentView = viewCopy[activeNav] ?? viewCopy.Overview;
  const hasRuns = runData.length > 0;
  const latestRun = runData[0] ?? emptyRun;
  const latestTotal = latestRun.passed + latestRun.failed + latestRun.skipped;
  const latestPassRate = latestTotal ? (latestRun.passed / latestTotal) * 100 : 0;
  const averageDuration = runData.length ? Math.round(runData.reduce((total, run) => total + run.durationMs, 0) / runData.length) : 0;
  const trendRuns = [...runData].slice(0, 7).reverse();
  const overallTotals = runData.reduce((acc, run) => ({ passed: acc.passed + run.passed, failed: acc.failed + run.failed, skipped: acc.skipped + run.skipped }), { passed: 0, failed: 0, skipped: 0 });
  const overallTotal = overallTotals.passed + overallTotals.failed + overallTotals.skipped;
  const overallPassRate = overallTotal ? (overallTotals.passed / overallTotal) * 100 : 0;
  const totalFlaky = useMemo(() => new Set(runData.flatMap((run) => run.flakyTests)).size, [runData]);
  const browserCoverage = useMemo(() => {
    const counts = new Map<string, { passed: number; total: number }>();
    for (const run of runData) {
      for (const name of run.browser.split(",").map((b) => b.trim()).filter(Boolean)) {
        const entry = counts.get(name) ?? { passed: 0, total: 0 };
        entry.passed += run.passed;
        entry.total += run.passed + run.failed + run.skipped;
        counts.set(name, entry);
      }
    }
    return [...counts.entries()].map(([name, { passed, total }]) => ({ name, rate: total ? Math.round((passed / total) * 100) : 0 }));
  }, [runData]);
  const projectHealth = Math.round(Math.max(0, Math.min(100, overallPassRate - totalFlaky * 2 - bugs.filter((bug) => bug.status !== "Resolved").length)));
  const prevRun = runData[1];
  const passRateDelta = prevRun ? (() => { const prevTotal = prevRun.passed + prevRun.failed + prevRun.skipped; return (prevTotal ? (latestRun.passed / latestTotal) * 100 : 0) - (prevTotal ? (prevRun.passed / prevTotal) * 100 : 0); })() : 0;
  const failedDelta = prevRun ? latestRun.failed - prevRun.failed : 0;
  const durationDelta = prevRun ? latestRun.durationMs - prevRun.durationMs : 0;
  const sparkData = useMemo(() => trendRuns.map((run) => { const total = run.passed + run.failed + run.skipped; return total ? Math.round((run.passed / total) * 100) : 0; }), [trendRuns]);
  const attentionItems = useMemo(() => {
    const grouped = new Map<string, { name: string; path: string; count: number }>();
    for (const run of runData) {
      for (const failure of run.failures) {
        const current = grouped.get(failure.name);
        grouped.set(failure.name, { name: failure.name, path: failure.path, count: (current?.count ?? 0) + 1 });
      }
    }
    const observedRuns = Math.max(runData.length, 1);
    return [...grouped.values()].sort((a, b) => b.count - a.count).slice(0, 3).map((item) => ({
      ...item,
      rate: `${Math.round((item.count / observedRuns) * 100)}%`,
      countLabel: `${item.count} of ${observedRuns}`,
      severity: item.count >= 3 ? "High" : item.count === 2 ? "Medium" : "Low",
    }));
  }, [runData]);
  const notifications = [
    ...(latestRun.failed > 0 ? [{ title: `${latestRun.failed} failed tests`, detail: `Latest run ${latestRun.id} needs investigation`, view: "Test runs", tone: "danger" }] : []),
    ...(totalFlaky > 0 ? [{ title: `${totalFlaky} flaky test${totalFlaky === 1 ? "" : "s"}`, detail: "Instability detected in recent retry history", view: "Flaky tests", tone: "warning" }] : []),
    ...(bugs.filter((bug) => bug.status !== "Resolved").length > 0 ? [{ title: `${bugs.filter((bug) => bug.status !== "Resolved").length} active bug${bugs.filter((bug) => bug.status !== "Resolved").length === 1 ? "" : "s"}`, detail: "Bug-management items are still unresolved", view: "Bugs", tone: "info" }] : []),
  ];
  const workflowSnippet = `- name: Send results to TestOps
  if: always()
  run: |
    curl --fail-with-body \\
      -X POST \\
      -H "Authorization: Bearer \${{ secrets.TESTOPS_TOKEN }}" \\
      -H "Content-Type: application/json" \\
      --data-binary @playwright-report.json \\
      "\${{ vars.TESTOPS_URL }}/api/ingest/playwright?projectId=${activeProjectId}"`;

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const report = JSON.parse(await file.text()) as unknown;
      const importedRun = parsePlaywrightReport(report, file.name);
      const response = await fetch(`${BASE}/api/runs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId: activeProjectId, run: importedRun }),
      });
      const savedToDatabase = response.ok;
      setRunData((current) => {
        const next = [importedRun, ...current];
        if (!savedToDatabase) {
          const importedOnly = next.filter((run) => run.imported).slice(0, 50);
          window.localStorage.setItem("testops:imported-runs", JSON.stringify(importedOnly));
        }
        return next;
      });
      setSyncState(savedToDatabase ? "connected" : "local");
      setNoticeType("success");
      setNotice(`${file.name} imported — ${importedRun.passed + importedRun.failed + importedRun.skipped} tests saved`);
      setSelectedRun(importedRun);
    } catch (error) {
      setNoticeType("error");
      setNotice(error instanceof Error ? error.message : "The report could not be imported.");
    }
    event.target.value = "";
    window.setTimeout(() => setNotice(""), 3500);
  }

  async function deleteRun(run: TestRun) {
    if (!run.imported) return;
    const response = await fetch(`${BASE}/api/runs/${encodeURIComponent(run.key)}`, { method: "DELETE" });
    if (!response.ok) {
      setNoticeType("error");
      setNotice("The run could not be deleted from the database.");
      return;
    }
    setRunData((current) => current.filter((item) => item.key !== run.key));
    setSelectedRun(null);
    setNoticeType("success");
    setNotice(`Run ${run.id} deleted`);
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const environment = String(formData.get("environment") ?? "Production");
    if (!name) return;
    setCreatingProject(true);
    try {
      const response = await fetch(`${BASE}/api/projects`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, environment }),
      });
      const payload = await response.json() as { project?: Project; error?: string };
      if (!response.ok || !payload.project) {
        setNoticeType("error");
        setNotice(payload.error ?? "The project could not be created.");
        return;
      }
      setProjects((current) => [...current, payload.project!]);
      setActiveProjectId(payload.project.id);
      setWorkspaceMenuOpen(false);
      setProjectModalOpen(false);
      setNoticeType("success");
      setNotice(`${payload.project.name} created`);
      window.setTimeout(() => setNotice(""), 2500);
    } catch {
      setNoticeType("error");
      setNotice("The project could not be created because the server is unavailable.");
    } finally {
      setCreatingProject(false);
    }
  }

  async function saveProjectSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const environment = String(formData.get("environment") ?? "").trim();
    const response = await fetch(`${BASE}/api/projects/${encodeURIComponent(activeProjectId)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, environment }),
    });
    const payload = await response.json() as { project?: Project; error?: string };
    if (!response.ok || !payload.project) {
      setNoticeType("error");
      setNotice(payload.error ?? "Project settings could not be saved.");
      return;
    }
    setProjects((current) => current.map((project) => project.id === activeProjectId ? payload.project! : project));
    setNoticeType("success");
    setNotice("Project settings saved");
    window.setTimeout(() => setNotice(""), 2500);
  }

  async function createBugFromRun(run: TestRun, failureIndex = 0) {
    const failure = run.failures[failureIndex];
    if (!failure) return;
    if (!run.imported) {
      const runResponse = await fetch(`${BASE}/api/runs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId: activeProjectId, run: { ...run, imported: true } }),
      });
      if (!runResponse.ok) {
        setNoticeType("error");
        setNotice("The source run could not be saved before creating the bug.");
        return;
      }
    }
    const response = await fetch(`${BASE}/api/bugs`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        projectId: activeProjectId,
        runKey: run.key,
        title: failure.name,
        priority: "High",
        error: failure.message,
        file: failure.path,
      }),
    });
    const payload = await response.json() as { bug?: BugRecord; error?: string };
    if (!response.ok || !payload.bug) {
      setNoticeType("error");
      setNotice(payload.error ?? "The bug could not be created.");
      return;
    }
    setBugs((current) => [payload.bug!, ...current.filter((bug) => bug.id !== payload.bug!.id)]);
    setSelectedRun(null);
    setNoticeType("success");
    setNotice(`Bug created from ${run.id}`);
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function updateBug(id: string, changes: Partial<Pick<BugRecord, "status" | "priority">>) {
    const response = await fetch(`${BASE}/api/bugs/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(changes),
    });
    if (!response.ok) {
      setNoticeType("error");
      setNotice("The bug could not be updated.");
      return;
    }
    setBugs((current) => current.map((bug) => bug.id === id ? { ...bug, ...changes } : bug));
  }

  async function deleteBug(id: string) {
    const response = await fetch(`${BASE}/api/bugs/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!response.ok) {
      setNoticeType("error");
      setNotice("The bug could not be deleted.");
      return;
    }
    setBugs((current) => current.filter((bug) => bug.id !== id));
    setNoticeType("success");
    setNotice("Bug deleted");
    window.setTimeout(() => setNotice(""), 2500);
  }

  async function copyWorkflow() {
    await navigator.clipboard.writeText(workflowSnippet);
    setCopied(true);
    setNoticeType("success");
    setNotice("GitHub Actions step copied");
    window.setTimeout(() => { setCopied(false); setNotice(""); }, 2500);
  }

  function downloadRunReport(run: TestRun) {
    const payload = {
      exportedAt: new Date().toISOString(),
      project: activeProject,
      run,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `testops-${activeProject.id}-${run.id.replace(/[^a-z0-9-]/gi, "")}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNoticeType("success");
    setNotice(`Run ${run.id} report downloaded`);
    window.setTimeout(() => setNotice(""), 2500);
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><TestTubeDiagonal size={21} strokeWidth={2.2} /></div>
          <span>Test<span>Ops</span></span>
          <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}><X size={18} /></button>
        </div>

        <div className="workspace-wrap">
          <button className="workspace-card" aria-expanded={workspaceMenuOpen} onClick={() => setWorkspaceMenuOpen((open) => !open)}>
            <div className="workspace-logo">{activeProject.name.charAt(0).toUpperCase()}</div>
            <div><strong>{activeProject.name}</strong><span>{activeProject.environment} workspace</span></div>
            <ChevronDown size={16} />
          </button>
          {workspaceMenuOpen && <div className="workspace-menu">
            {projects.map((project) => <button key={project.id} className={project.id === activeProjectId ? "selected" : ""} onClick={() => { setSyncState("loading"); setActiveProjectId(project.id); setWorkspaceMenuOpen(false); }}><span>{project.name}</span><small>{project.environment}</small></button>)}
            <button className="new-project" onClick={() => { setWorkspaceMenuOpen(false); setProjectModalOpen(true); }}>+ New project</button>
          </div>}
        </div>

        <nav aria-label="Main navigation">
          <p className="nav-label">Workspace</p>
          {navItems.map(({ label, icon: Icon, badge }) => (
            <button key={label} className={`nav-item ${activeNav === label ? "active" : ""}`} onClick={() => { setActiveNav(label); setSidebarOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              <Icon size={18} /><span>{label}</span>{label === "Test runs" ? <em>{runData.length}</em> : label === "Bugs" ? <em>{bugs.filter((bug) => bug.status !== "Resolved").length}</em> : label === "Flaky tests" ? (totalFlaky ? <em>{totalFlaky}</em> : null) : badge && <em>{badge}</em>}
            </button>
          ))}
          <p className="nav-label nav-label-second">Manage</p>
          <button className={`nav-item ${activeNav === "Settings" ? "active" : ""}`} onClick={() => { setActiveNav("Settings"); setSidebarOpen(false); }}><Settings size={18} /><span>Settings</span></button>
          <a className="nav-item" href={`${BASE}/docs`}><BookOpen size={18} /><span>Documentation</span></a>
        </nav>

        <div className="sidebar-bottom">
          <div className="health-head"><span>Project health</span><strong>{hasRuns ? projectHealth : "—"}</strong></div>
          <div className="health-track"><span style={{ width: `${hasRuns ? projectHealth : 0}%` }} /></div>
          <p>{hasRuns ? `${projectHealth >= 90 ? "Healthy" : projectHealth >= 70 ? "Good, but needs attention" : "At risk"}, ${totalFlaky} flaky test${totalFlaky === 1 ? "" : "s"}${bugs.filter((bug) => bug.status !== "Resolved").length ? `, ${bugs.filter((bug) => bug.status !== "Resolved").length} open bug${bugs.filter((bug) => bug.status !== "Resolved").length === 1 ? "" : "s"}` : ""}.` : "Import a report to start tracking project health."}</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button className="icon-button menu-button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button>
          <label className="search-box">
            <Search size={17} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search runs, branches, commits..." aria-label="Search test runs" />
            <kbd>⌘ K</kbd>
          </label>
          <div className="topbar-actions">
            <span className={`sync-status ${syncState}`}><i />{syncState === "connected" ? "Database connected" : syncState === "loading" ? "Syncing" : "Local mode"}</span>
            <div className="notification-wrap">
              <button className={`icon-button notification ${notificationsOpen ? "active" : ""}`} aria-label={`Notifications${notifications.length ? `, ${notifications.length} unread` : ""}`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Bell size={19} />{notifications.length > 0 && <i />}</button>
              {notificationsOpen && <div className="notification-popover">
                <div><strong>Quality alerts</strong><span>{notifications.length ? `${notifications.length} items need attention` : "Everything looks healthy"}</span></div>
                {notifications.length ? notifications.map((item) => <button key={item.view} onClick={() => { setActiveNav(item.view); setNotificationsOpen(false); }}><i className={item.tone} /><span><strong>{item.title}</strong><small>{item.detail}</small></span><ArrowRight size={14} /></button>) : <p><CircleCheckBig size={22} />No new quality alerts.</p>}
              </div>}
            </div>
            <div className="avatar">GX</div>
          </div>
        </header>

        <div className="page">
          <section className="page-heading">
            <div>
              <p className="eyebrow">{activeProject.name.toUpperCase()} <span>/</span> {activeNav.toUpperCase()}</p>
              <h1>{currentView.title}</h1>
              <p>{currentView.description}</p>
            </div>
            {(activeNav === "Overview" || activeNav === "Test runs") && <label className="upload-button">
              <Upload size={17} /> Upload report
              <input type="file" accept=".json,application/json" onChange={handleUpload} />
            </label>}
          </section>

          {activeNav === "Projects" && <section className="projects-view">
            <div className="projects-toolbar"><div><strong>{projects.length} projects</strong><span>Each project has an independent run and bug history.</span></div><button onClick={() => setProjectModalOpen(true)}>+ Create project</button></div>
            <div className="project-grid">
              {projects.map((project) => {
                const selected = project.id === activeProjectId;
                return <button className={`project-card ${selected ? "selected" : ""}`} key={project.id} onClick={() => { setSyncState("loading"); setActiveProjectId(project.id); }}>
                  <div className="project-card-head"><span>{project.name.charAt(0).toUpperCase()}</span>{selected && <em><Check size={13} /> Active</em>}</div>
                  <h2>{project.name}</h2><p>{project.environment} environment</p>
                  <div><span><strong>{selected ? runData.length : "—"}</strong>Test runs</span><span><strong>{selected ? bugs.length : "—"}</strong>Bugs</span></div>
                  <code>{project.id}</code>
                </button>;
              })}
            </div>
          </section>}

          {activeNav === "Settings" && <section className="settings-view">
            <form className="settings-card" key={activeProjectId} onSubmit={(event) => void saveProjectSettings(event)}>
              <div className="settings-card-head"><span><Settings size={19} /></span><div><h2>General settings</h2><p>Update the name and environment shown throughout TestOps.</p></div></div>
              <label>Project name<input name="name" defaultValue={activeProject.name} required /></label>
              <label>Environment<select name="environment" defaultValue={activeProject.environment}><option>Production</option><option>Staging</option><option>Development</option><option>QA</option></select></label>
              <label>Project ID<input value={activeProject.id} readOnly /><small>Used by the CI ingestion endpoint and cannot be changed.</small></label>
              <button type="submit">Save changes</button>
            </form>
            <aside className="settings-summary">
              <div><span className="settings-status"><i /> Connected</span><h2>Project configuration</h2></div>
              <dl><div><dt>Database</dt><dd>SQLite</dd></div><div><dt>Stored runs</dt><dd>{runData.filter((run) => run.imported).length}</dd></div><div><dt>Tracked bugs</dt><dd>{bugs.length}</dd></div><div><dt>Ingestion</dt><dd>Enabled</dd></div></dl>
              <code>/api/ingest/playwright?projectId={activeProject.id}</code>
              <a href={`${BASE}/docs#github-actions`}>View integration documentation <ArrowRight size={14} /></a>
            </aside>
          </section>}

          {(activeNav === "Overview" || activeNav === "Integrations") && <section className="integration-panel" id="integrations">
            <div className="integration-summary">
              <span className="integration-logo"><Workflow size={22} /></span>
              <div><p>AUTOMATION MILESTONE</p><h2>GitHub Actions ingestion</h2><span>Send every Playwright run to TestOps automatically—even when the tests fail.</span></div>
              <span className="endpoint-ready"><i /> Endpoint ready</span>
              <button className="integration-toggle" onClick={() => setIntegrationOpen((open) => !open)}>{integrationOpen ? "Hide setup" : "Show setup"}<ChevronDown size={15} /></button>
            </div>
            {integrationOpen && <div className="integration-body">
              <div className="setup-steps">
                <div><em>1</em><span><strong>JSON reporter</strong><small>Write results to playwright-report.json</small></span><CheckCircle2 size={17} /></div>
                <div><em>2</em><span><strong>Repository secret</strong><small>Add TESTOPS_TOKEN to GitHub Actions</small></span><CheckCircle2 size={17} /></div>
                <div><em>3</em><span><strong>Send every run</strong><small>Use the workflow step on the right</small></span><CheckCircle2 size={17} /></div>
                <p>Local token: <code>testops-local-token</code><br />Hosted deployments require a private <code>TESTOPS_INGEST_TOKEN</code>.<br /><a className="inline-docs-link" href={`${BASE}/docs#github-actions`}>Open the full setup guide →</a></p>
              </div>
              <div className="workflow-code">
                <div><span>.github/workflows/playwright.yml</span><button onClick={() => void copyWorkflow()}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy step"}</button></div>
                <pre><code>{workflowSnippet}</code></pre>
              </div>
            </div>}
          </section>}

          {activeNav === "Overview" && <><section className={`signal-strip ${hasRuns ? latestRun.status.toLowerCase() : "empty"}`} aria-label="Latest run status">
            <div className="signal-icon"><TriangleAlert size={21} /></div>
            <div className="signal-copy"><strong>{hasRuns ? `Latest run ${latestRun.status.toLowerCase()}` : "Ready for your first report"}</strong><span>{hasRuns ? <>{latestRun.failed ? `${latestRun.failed} tests need your attention` : "All tests completed successfully"} on <b>{latestRun.branch}</b></> : "Upload a Playwright JSON report to begin tracking quality."}</span></div>
            <div className="signal-meta"><span>{hasRuns ? `Run ${latestRun.id}` : "No runs yet"}</span><span>{latestRun.time}</span></div>
            {hasRuns && <button onClick={() => setSelectedRun(latestRun)}>Inspect run <ArrowRight size={16} /></button>}
          </section>

          <section className="metrics-grid">
            <article className="metric-card">
              <div className="metric-top"><span className="metric-icon green"><CircleCheckBig size={19} /></span><em>{prevRun ? `${passRateDelta >= 0 ? "+" : ""}${passRateDelta.toFixed(1)}%` : "—"}</em></div>
              <p>Pass rate</p><strong>{latestPassRate.toFixed(1)}<span>%</span></strong><small>Across {latestTotal} tests</small>
              <div className="spark-bars" aria-hidden="true">{(sparkData.length ? sparkData : [0, 0, 0, 0, 0, 0]).map((height, index) => <i key={index} style={{ height: `${Math.max(4, height)}%` }} />)}</div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-icon red"><CircleX size={19} /></span><em className={prevRun ? (failedDelta > 0 ? "negative" : "") : "neutral"}>{prevRun ? `${failedDelta >= 0 ? "+" : ""}${failedDelta}` : "—"}</em></div>
              <p>Failed tests</p><strong>{latestRun.failed}</strong><small>{latestRun.failures.length ? `${latestRun.failures.length} failure details captured` : "No failures in the latest run"}</small>
              <div className="mini-list">{latestRun.failures.slice(0, 2).map((failure, index) => <span key={failure.name}><i className={`dot ${index === 0 ? "critical" : ""}`} /> {failure.name.split(" › ").at(-1)}</span>)}</div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-icon amber"><TriangleAlert size={19} /></span><em className="neutral">{totalFlaky || "—"}</em></div>
              <p>Flaky tests</p><strong>{totalFlaky}</strong><small>Across all tracked runs</small>
              <div className="segmented-bar">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < totalFlaky ? "active" : ""} />)}</div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-icon blue"><Clock3 size={19} /></span><em>{prevRun ? `${durationDelta <= 0 ? "−" : "+"}${formatDuration(Math.abs(durationDelta))}` : "—"}</em></div>
              <p>Avg. duration</p><strong>{formatDuration(averageDuration)}</strong><small>Across {runData.length} recorded runs</small>
              <div className="duration-line" aria-hidden="true">{sparkData.map((_, i) => <i key={i} />)}</div>
            </article>
          </section>

          <section className="dashboard-grid">
            <article className="panel trend-panel">
              <div className="panel-heading">
                <div><h2>Test performance</h2><p>Pass rate and execution volume</p></div>
                <div className="period-tabs">{["7 days", "30 days", "90 days"].map((item) => <button key={item} className={period === item ? "selected" : ""} onClick={() => setPeriod(item)}>{item}</button>)}</div>
              </div>
              <div className="chart-wrap">
                <div className="chart-axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div>
                <div className="chart-area">
                  <div className="grid-lines"><i /><i /><i /><i /><i /></div>
                  <div className="chart-bars" style={{ gridTemplateColumns: `repeat(${trendRuns.length}, 1fr)` }}>{trendRuns.map((run) => { const total = run.passed + run.failed + run.skipped; const value = total ? Math.round((run.passed / total) * 100) : 0; return <div key={run.key}><span style={{ height: `${value}%` }}><b>{value}%</b></span><em>{run.id}</em></div>; })}</div>
                </div>
              </div>
              <div className="chart-legend"><span><i className="legend-pass" />Pass rate</span><span><i className="legend-runs" />{latestTotal} tests in latest run</span><strong>{period} view</strong></div>
            </article>

            <article className="panel browser-panel">
              <div className="panel-heading"><div><h2>Browser coverage</h2><p>Latest run results</p></div><button className="icon-button" aria-label="More browser coverage options"><MoreHorizontal size={19} /></button></div>
              <div className="donut-row">
                <div className="donut"><div><strong>{latestTotal}</strong><span>tests</span></div></div>
                <div className="browser-legend">
                  {browserCoverage.length ? browserCoverage.map((browser) => (
                    <div key={browser.name}><span><i className={browser.name.toLowerCase()} />{browser.name}</span><strong>{browser.rate}%</strong></div>
                  )) : <div><span>No browser data yet</span><strong>—</strong></div>}
                </div>
              </div>
              <button className="text-button" onClick={() => setActiveNav("Test runs")}>View browser details <ArrowRight size={15} /></button>
            </article>
          </section></>}

          {(activeNav === "Overview" || activeNav === "Test runs") && <section className="panel runs-panel" id="test-runs">
            <div className="panel-heading">
              <div><h2>Recent test runs</h2><p>{filteredRuns.length} runs matching your workspace</p></div>
              <button className="outline-button" onClick={() => setActiveNav("Test runs")}>View all runs <ArrowRight size={15} /></button>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Run</th><th>Commit</th><th>Status</th><th>Results</th><th>Duration</th><th>Started</th><th /></tr></thead>
                <tbody>
                  {filteredRuns.map((run) => (
                    <tr key={run.key} onClick={() => setSelectedRun(run)}>
                      <td><strong>{run.id}</strong><span><GitBranch size={13} />{run.branch}</span></td>
                      <td><strong>{run.commit}</strong><span>{run.browser} · {run.imported ? run.sourceFile : "staging"}</span></td>
                      <td><span className={`status ${run.status.toLowerCase()}`}>{run.status === "Passed" ? <Check size={13} /> : <X size={13} />}{run.status}</span></td>
                      <td><div className="result-counts"><span className="passed">{run.passed}</span><span className="failed">{run.failed}</span><span>{run.skipped}</span></div></td>
                      <td>{run.duration}</td><td>{run.time}</td><td><button className="icon-button" aria-label={`Open ${run.id}`}><ArrowRight size={17} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredRuns.length === 0 && <div className="empty-state"><Search size={24} /><strong>No test runs found</strong><span>Try a different run, branch, commit, or browser.</span></div>}
            </div>
          </section>}

          {(activeNav === "Overview" || activeNav === "Bugs") && <section className="panel bugs-panel" id="bugs">
            <div className="panel-heading">
              <div><h2>Bug management</h2><p>{bugs.filter((bug) => bug.status !== "Resolved").length} active bugs linked to automated test failures</p></div>
              <span className="bug-total"><Bug size={14} /> {bugs.length} total</span>
            </div>
            <div className="bug-list">
              {bugs.map((bug) => <div className="bug-row" key={bug.id}>
                <span className={`priority-mark ${bug.priority.toLowerCase()}`} />
                <div className="bug-title"><strong>{bug.title}</strong><span>{bug.file || "No source file"} · Run {bug.runId}</span></div>
                <label><span>Priority</span><select value={bug.priority} onChange={(event) => void updateBug(bug.id, { priority: event.target.value as BugRecord["priority"] })}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label>
                <label><span>Status</span><select className={`bug-status ${bug.status.toLowerCase().replace(" ", "-")}`} value={bug.status} onChange={(event) => void updateBug(bug.id, { status: event.target.value as BugRecord["status"] })}><option>Open</option><option>In Progress</option><option>Resolved</option></select></label>
                <button className="icon-button" aria-label={`Open source run ${bug.runId}`} onClick={() => { const run = runData.find((item) => item.key === bug.runKey); if (run) setSelectedRun(run); }}><ExternalLink size={15} /></button>
                <button className="icon-button bug-delete" aria-label={`Delete bug ${bug.title}`} onClick={() => void deleteBug(bug.id)}><Trash2 size={15} /></button>
              </div>)}
              {bugs.length === 0 && <div className="empty-state"><Bug size={24} /><strong>No tracked bugs yet</strong><span>Open a failed run and choose “Create bug from failure.”</span></div>}
            </div>
          </section>}

          {(activeNav === "Overview" || activeNav === "Flaky tests") && <section className="panel flaky-panel" id="flaky-tests">
            <div className="panel-heading"><div><h2>Tests needing attention</h2><p>Unstable tests detected across the last 10 runs</p></div><button className="outline-button" onClick={() => setActiveNav("Flaky tests")}>Review flaky tests</button></div>
            <div className="flaky-list">
              {attentionItems.map((failure) => <div className="flaky-row" key={failure.name}><span className={`severity ${failure.severity.toLowerCase()}`}><TriangleAlert size={16} /></span><div><strong>{failure.name}</strong><span>{failure.path}</span></div><div className="failure-rate"><strong>{failure.rate}</strong><span>failure rate</span></div><div className="failure-count"><strong>{failure.countLabel}</strong><span>recent runs</span></div><button className="icon-button" aria-label={`Inspect ${failure.name}`}><ExternalLink size={16} /></button></div>)}
              {attentionItems.length === 0 && <div className="empty-state"><CircleCheckBig size={24} /><strong>No failures recorded</strong><span>Imported failures and flaky tests will appear here.</span></div>}
            </div>
          </section>}
        </div>
      </main>

      {sidebarOpen && <button className="mobile-overlay" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}

      {projectModalOpen && <div className="modal-backdrop" onClick={() => !creatingProject && setProjectModalOpen(false)}>
        <form className="project-modal" role="dialog" aria-modal="true" aria-labelledby="new-project-title" onSubmit={(event) => void createProject(event)} onClick={(event) => event.stopPropagation()}>
          <div className="modal-head"><div><p>NEW WORKSPACE</p><h2 id="new-project-title">Create a project</h2></div><button type="button" className="icon-button" aria-label="Close project dialog" disabled={creatingProject} onClick={() => setProjectModalOpen(false)}><X size={19} /></button></div>
          <p className="modal-copy">Projects keep test runs, quality trends, bugs, and CI ingestion separate.</p>
          <label>Project name<input name="name" placeholder="e.g. Checkout Web" maxLength={80} autoFocus required /></label>
          <label>Environment<select name="environment" defaultValue="Production"><option>Production</option><option>Staging</option><option>Development</option><option>QA</option></select></label>
          <div className="modal-actions"><button type="button" disabled={creatingProject} onClick={() => setProjectModalOpen(false)}>Cancel</button><button type="submit" disabled={creatingProject}>{creatingProject ? "Creating…" : "Create project"}</button></div>
        </form>
      </div>}

      {selectedRun && (
        <div className="drawer-backdrop" onClick={() => setSelectedRun(null)}>
          <aside className="run-drawer" onClick={(event) => event.stopPropagation()} aria-label={`Details for run ${selectedRun.id}`}>
            <div className="drawer-head"><div><p>TEST RUN</p><h2>{selectedRun.id}</h2></div><button className="icon-button" onClick={() => setSelectedRun(null)} aria-label="Close run details"><X size={20} /></button></div>
            <span className={`drawer-status ${selectedRun.status.toLowerCase()}`}>{selectedRun.status === "Passed" ? <CircleCheckBig size={18} /> : <CircleX size={18} />}{selectedRun.status}</span>
            <dl className="run-facts"><div><dt>Branch</dt><dd><GitBranch size={15} />{selectedRun.branch}</dd></div><div><dt>Commit</dt><dd>{selectedRun.commit}</dd></div><div><dt>Browser</dt><dd>{selectedRun.browser}</dd></div><div><dt>Duration</dt><dd>{selectedRun.duration}</dd></div></dl>
            <div className="drawer-results"><div><strong>{selectedRun.passed}</strong><span>Passed</span></div><div><strong>{selectedRun.failed}</strong><span>Failed</span></div><div><strong>{selectedRun.skipped}</strong><span>Skipped</span></div></div>
            {selectedRun.failed > 0 ? <div className="failure-stack">
              {selectedRun.failures.length ? selectedRun.failures.map((failure, index) => <div className="failure-box" key={`${failure.name}-${index}`}><div><TriangleAlert size={18} /><span><strong>{failure.name}</strong><small>{failure.path}{failure.retried ? " · retried" : ""}</small></span></div><code>{failure.message}</code><button onClick={() => void createBugFromRun(selectedRun, index)}>Create bug from failure <Bug size={16} /></button></div>) : <div className="failure-box"><div><TriangleAlert size={18} /><strong>{selectedRun.failed} failed tests</strong></div><code>Open the original Playwright report to inspect the failure details.</code></div>}
            </div> : <div className="success-box"><CircleCheckBig size={28} /><strong>Everything passed</strong><p>All tests completed successfully with no failures.</p></div>}
            <button className="drawer-link" onClick={() => downloadRunReport(selectedRun)}>Download full run report <FileCode2 size={16} /></button>
            {selectedRun.imported && <button className="delete-run" onClick={() => void deleteRun(selectedRun)}><Trash2 size={15} /> Delete imported run</button>}
          </aside>
        </div>
      )}

      {notice && <div className={`toast ${noticeType}`}><FileCode2 size={18} /><span>{notice}</span>{noticeType === "success" ? <Check size={17} /> : <X size={17} />}</div>}
    </div>
  );
}
