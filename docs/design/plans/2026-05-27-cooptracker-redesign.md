# CoopTracker UI Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the entire CoopTracker UI from a passive tracker into an active workflow guide with better navigation, per-job prep progress, an AI diff review for resumes, a structured cover letter flow, and resume-based Scout suggestions.

**Architecture:** All state stays in `App.jsx` with localStorage persistence — no state management library added. New utilities (`correctionPairs.js`, `scoutMatch.js`, `pdfTypography.js`) are pure functions over localStorage. UI components are restructured in place; no new routing is added.

**Tech Stack:** React 18, Vite, React Router v6, inline JSX styles + CSS custom properties, Ollama (local AI), `@react-pdf/renderer` for PDF export, `localStorage` for all persistence.

---

## Task 1: CSS Foundation — Inter font + design tokens

**Files:**
- Modify: `index.html`
- Modify: `src/index.css`

- [ ] **Step 1: Update Google Fonts import in `index.html`**

Replace the existing `<link>` tag for Google Fonts with:
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
```

- [ ] **Step 2: Update CSS variables and font in `src/index.css`**

Replace the `@import` line and `:root` block and `body` font-family:

```css
/* Remove the old @import line entirely — fonts now load from index.html */

:root {
  --bg: #0d0d10;
  --bg2: #111318;
  --bg3: #18181f;
  --border: #1e1e24;
  --border2: #2a2a35;
  --text: #e8e8f0;
  --text2: #9090a8;
  --text3: #5a5a70;
  --accent: #7c6bff;
  --accent2: #b8a9ff;
  --green: #3ddc84;
  --yellow: #ffd166;
  --red: #ff6b6b;
  --orange: #ff9f43;
  --cyan: #48cae4;
  --font-sans: 'Inter', sans-serif;
  --font-mono: 'Space Mono', monospace;
  /* Gradient — used ONLY on status badges and progress strips */
  --gradient: linear-gradient(90deg, #7c6bff, #48cae4);
}
```

In the `body` rule, change:
```css
font-family: var(--font-sans);
```

- [ ] **Step 3: Add topnav CSS, remove sidebar CSS**

In `src/index.css`, replace the entire `.sidebar`, `.logo`, `.logo-text`, `.nav-links`, `.nav-item`, `.nav-item.active`, `.nav-icon`, `.sidebar-stats`, `.stat-pill` blocks with:

```css
/* Top navigation */
.topnav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 48px;
  background: #0a0a0d;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  padding: 0 24px;
  gap: 0;
  z-index: 100;
}

.topnav-logo {
  font-family: var(--font-sans);
  font-weight: 800;
  font-size: 15px;
  letter-spacing: -0.3px;
  color: var(--text);
  margin-right: 32px;
  text-decoration: none;
}

.topnav-links {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
}

.topnav-item {
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text3);
  text-decoration: none;
  border: none;
  background: transparent;
  cursor: pointer;
  height: 48px;
  display: flex;
  align-items: center;
  border-bottom: 2px solid transparent;
  border-radius: 0;
}

.topnav-item.active,
.topnav-item:hover {
  color: var(--text);
}

.topnav-item.active {
  border-bottom-color: var(--accent);
  color: var(--accent);
}

.topnav-add-btn {
  margin-left: auto;
  background: var(--accent);
  color: #fff;
  border: none;
  border-radius: 6px;
  padding: 6px 14px;
  font-size: 13px;
  font-weight: 600;
  font-family: var(--font-sans);
  cursor: pointer;
}

.topnav-add-btn:hover { opacity: 0.9; }

/* Breadcrumb row (shown below topnav on detail pages) */
.breadcrumb-row {
  height: 36px;
  background: #0a0a0d;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  padding: 0 24px;
  gap: 8px;
  font-size: 12px;
  color: var(--text3);
  position: fixed;
  top: 48px;
  left: 0;
  right: 0;
  z-index: 99;
}

.breadcrumb-row a, .breadcrumb-row span { color: var(--text3); text-decoration: none; }
.breadcrumb-row .breadcrumb-current { color: var(--text2); font-weight: 500; }

/* App layout — account for fixed topnav */
.app { display: flex; flex-direction: column; width: 100%; min-height: 100vh; }
.app-body { margin-top: 48px; flex: 1; display: flex; }
.main-content { flex: 1; overflow-y: auto; }
```

- [ ] **Step 4: Add progress strip CSS**

Add to `src/index.css`:
```css
/* Prep progress strip on job cards */
.prep-strip {
  display: flex;
  gap: 3px;
}

.prep-segment {
  height: 3px;
  flex: 1;
  background: var(--border2);
  border-radius: 2px;
  transition: background 0.2s;
}

.prep-segment.done {
  background: var(--gradient);
}

/* Status badge gradient */
.status-badge-applied,
.status-badge-phone_screen,
.status-badge-interview,
.status-badge-offer {
  background: var(--gradient);
  color: #fff;
  border: none;
}
```

- [ ] **Step 5: Start dev server and verify fonts loaded**

```bash
cd "/home/sourish/Documents/Development/Obsidian/Second Brain/wiki/personal/projects/coop-tracker"
npm run dev
```

Open http://localhost:5173. Verify Inter font is rendering (text should look crisper than the old Syne/Space Mono). The layout will be broken until Task 2 — that's expected.

- [ ] **Step 6: Commit**

```bash
git add src/index.css index.html
git commit -m "feat: update design tokens — Inter font, new CSS variables, topnav styles"
```

---

## Task 2: Top Navigation

**Files:**
- Modify: `src/App.jsx`

The current `App.jsx` renders a `<nav className="sidebar">` inside the `.app` div alongside `<main className="main-content">`. Replace the sidebar with a horizontal top nav.

- [ ] **Step 1: Replace sidebar nav with topnav in `src/App.jsx`**

Find the return block in `AppInner` that starts with `<div className="app">`. Replace the `<nav className="sidebar">` block and the surrounding structure with:

```jsx
return (
  <div className="app">
    <nav className="topnav">
      <NavLink className="topnav-logo" to="/dashboard">CoopHunt</NavLink>
      <div className="topnav-links">
        <NavLink className={({ isActive }) => `topnav-item${isActive ? " active" : ""}`} to="/dashboard">
          Applications
        </NavLink>
        <NavLink className={({ isActive }) => `topnav-item${isActive ? " active" : ""}`} to="/resume">
          Resume
          {!hasResume && <span style={{ marginLeft: 6, width: 6, height: 6, borderRadius: "50%", background: "var(--yellow)", display: "inline-block" }} />}
        </NavLink>
        <NavLink className={({ isActive }) => `topnav-item${isActive ? " active" : ""}`} to="/scout">
          Scout
        </NavLink>
        <NavLink className={({ isActive }) => `topnav-item${isActive ? " active" : ""}`} to="/settings">
          Settings
        </NavLink>
      </div>
      <button className="topnav-add-btn" onClick={() => navigate("/add")}>+ Add Job</button>
    </nav>

    <div className="app-body">
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={
            <Dashboard
              applications={applications}
              onSelectJob={(id) => navigate(`/detail/${id}`)}
              onDeleteJob={(id) => deleteApplication(id)}
            />
          } />
          <Route path="/add" element={
            <AddJob
              onAdd={addApplication}
              onCancel={() => { navigate("/dashboard"); setPrefillData(null); }}
              prefilled={prefillData}
            />
          } />
          <Route path="/detail/:id" element={<JobDetailRoute />} />
          <Route path="/resume" element={
            <ResumeSetup resumeData={resumeData} onChange={setResumeData} />
          } />
          <Route path="/scout" element={
            <Scout applications={applications} onScoutAdd={addScoutJob} resumeData={resumeData} />
          } />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  </div>
);
```

Note: `onAddJob` prop removed from `Dashboard` — "Add Job" is now in the top nav.

- [ ] **Step 2: Remove `onAddJob` prop from Dashboard call sites**

`Dashboard.jsx` currently receives `onAddJob`. Remove the prop from `Dashboard` and remove the "+ Add Job" button inside `Dashboard` (it's now in the top nav). In `Dashboard.jsx`, delete the `onAddJob` parameter and its button usage.

- [ ] **Step 3: Verify navigation works**

Open http://localhost:5173. Confirm:
- Top nav renders with Applications / Resume / Scout / Settings links
- "+ Add Job" button navigates to `/add`
- Active nav item highlights with purple underline

- [ ] **Step 4: Commit**

```bash
git add src/App.jsx src/components/Dashboard.jsx
git commit -m "feat: replace sidebar with top navigation bar"
```

---

## Task 3: Dashboard — card redesign with prep progress strip

**Files:**
- Modify: `src/components/Dashboard.jsx`

The prep progress for each card is derived from:
- Resume done: `jobResumes[app.id]` exists (passed as prop from App)
- Cover letter done: `app.coverLetter` truthy
- Applied: `app.status === 'applied'` or beyond

- [ ] **Step 1: Add `jobResumes` prop to Dashboard**

In `src/App.jsx`, update the Dashboard route to pass `jobResumes`:
```jsx
<Dashboard
  applications={applications}
  jobResumes={jobResumes}
  onSelectJob={(id) => navigate(`/detail/${id}`)}
  onDeleteJob={(id) => deleteApplication(id)}
/>
```

- [ ] **Step 2: Rewrite the job card in `Dashboard.jsx`**

Replace the entire applications list section with this updated card structure. The `STATUSES` array and `timeAgo` helper stay. Add `jobResumes` to the component props.

The stats row replaces the existing `byStatus` cards:

```jsx
{/* Stats row */}
<div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
  {STATUSES.slice(0, 5).map((s) => (
    <div key={s.key} style={{
      background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 6,
      padding: "6px 14px", display: "flex", alignItems: "center", gap: 8,
    }}>
      <span style={{ fontSize: 11, color: "var(--text3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>{s.label}</span>
      <span style={{ fontSize: 14, fontWeight: 700, color: s.color, fontFamily: "var(--font-mono)" }}>{byStatus[s.key].length}</span>
    </div>
  ))}
</div>
```

Replace the individual job card `<div className="card">` with:

```jsx
{applications.map((app) => {
  const resumeDone = !!(jobResumes && jobResumes[app.id]);
  const coverDone = !!app.coverLetter;
  const appliedDone = ["applied", "phone_screen", "interview", "offer", "rejected", "withdrawn"].includes(app.status);
  const isUrgent = app.deadline && (() => {
    const daysLeft = Math.ceil((new Date(app.deadline) - Date.now()) / 86400000);
    return daysLeft >= 0 && daysLeft <= 3;
  })();
  const status = STATUSES.find((s) => s.key === app.status);

  return (
    <div
      key={app.id}
      onClick={() => onSelectJob(app.id)}
      style={{
        background: "var(--bg2)",
        border: `1px solid ${isUrgent ? "var(--yellow)" : "var(--border)"}`,
        borderRadius: 8,
        padding: "12px 16px",
        cursor: "pointer",
        marginBottom: 6,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      {/* Top row */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {/* Logo */}
        <div style={{
          width: 36, height: 36, borderRadius: 8, flexShrink: 0,
          background: "var(--bg3)", border: "1px solid var(--border)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 14, fontWeight: 700, color: "var(--text2)",
          overflow: "hidden",
        }}>
          {app.logoUrl
            ? <img src={app.logoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
            : (app.company?.[0]?.toUpperCase() || "?")}
        </div>

        {/* Role + company */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 1, color: "var(--text)" }}>{app.role || "Untitled Role"}</div>
          <div style={{ fontSize: 12, color: "var(--text2)" }}>
            {app.company}{app.location ? ` · ${app.location}` : ""}
          </div>
        </div>

        {/* Right side: deadline, status, time */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
          {app.deadline && (
            <span style={{ fontSize: 11, color: isUrgent ? "var(--yellow)" : "var(--text3)", fontFamily: "var(--font-mono)" }}>
              {isUrgent ? "⚠ " : ""}Due {app.deadline}
            </span>
          )}
          <span style={{
            fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 4,
            ...(appliedDone && app.status !== "rejected" && app.status !== "withdrawn"
              ? { background: "var(--gradient)", color: "#fff" }
              : { border: "1px solid var(--border2)", color: status?.color || "var(--text2)" }
            ),
          }}>
            {status?.label || app.status}
          </span>
          <span style={{ fontSize: 11, color: "var(--text3)", fontFamily: "var(--font-mono)" }}>{timeAgo(app.addedAt)}</span>
          <button
            title="Delete"
            onClick={(e) => { e.stopPropagation(); if (window.confirm(`Delete "${app.role}" at ${app.company}?`)) onDeleteJob(app.id); }}
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text3)", padding: "4px 6px", borderRadius: 6, fontSize: 14 }}
          >✕</button>
        </div>
      </div>

      {/* Prep progress strip */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div className="prep-strip" style={{ flex: 1 }}>
          <div className={`prep-segment${resumeDone ? " done" : ""}`} title="Resume" />
          <div className={`prep-segment${coverDone ? " done" : ""}`} title="Cover Letter" />
          <div className={`prep-segment${appliedDone ? " done" : ""}`} title="Applied" />
        </div>
        <div style={{ fontSize: 10, color: "var(--text3)", fontFamily: "var(--font-mono)", flexShrink: 0 }}>
          {[resumeDone, coverDone, appliedDone].filter(Boolean).length}/3
        </div>
      </div>
    </div>
  );
})}
```

- [ ] **Step 3: Verify dashboard**

Open http://localhost:5173/dashboard. Confirm:
- Each job card shows role, company, status badge
- Prep strip shows 3 segments filling in based on resume/cover/applied state
- Urgent deadline cards get a yellow border
- Delete button still works

- [ ] **Step 4: Commit**

```bash
git add src/components/Dashboard.jsx src/App.jsx
git commit -m "feat: redesign dashboard cards with prep progress strip"
```

---

## Task 4: Job Detail — checklist sidebar layout

**Files:**
- Modify: `src/components/JobDetail.jsx`

Current: tab bar with 6 tabs (overview, company, resume, cover, outreach, notes).  
New: left checklist sidebar (steps: Job Info, Research, Resume, Cover Letter, Apply) + content pane.

Map tabs → steps:
- `overview` → `info`
- `company` → `research`
- `resume` → `resume`
- `cover` → `cover`
- `outreach` + `notes` → `apply` (merged)

- [ ] **Step 1: Add breadcrumb and layout wrappers to JobDetail**

At the top of the `return` in `JobDetail`, replace the outer container and tab bar with:

```jsx
// Replace const tabs = [...] and the tab bar render with:
const STEPS = [
  { key: "info",     label: "Job Info" },
  { key: "research", label: "Research" },
  { key: "resume",   label: "Resume" },
  { key: "cover",    label: "Cover Letter" },
  { key: "apply",    label: "Apply" },
];

// Replace activeTab state init: keep useState but default to "info"
// const [activeTab, setActiveTab] = useState("info");

// Step completion (used for ✓ indicators)
const stepDone = {
  info:     true, // always done once job exists
  research: !!(job.companyResearch || job.descriptionDigest),
  resume:   !!jobResume,
  cover:    !!job.coverLetter,
  apply:    ["applied","phone_screen","interview","offer","rejected","withdrawn"].includes(job.status),
};
```

Wrap the entire return in:
```jsx
<>
  {/* Breadcrumb */}
  <div className="breadcrumb-row">
    <a href="#" onClick={(e) => { e.preventDefault(); onBack(); }}>Applications</a>
    <span>/</span>
    <span className="breadcrumb-current">{job.role || "Job"} · {job.company || ""}</span>
  </div>

  {/* Detail layout — offset for topnav (48px) + breadcrumb (36px) */}
  <div style={{ display: "flex", height: "calc(100vh - 84px)", marginTop: 36 }}>

    {/* Checklist sidebar */}
    <div style={{
      width: 148, flexShrink: 0, background: "#0a0a0d", borderRight: "1px solid var(--border)",
      padding: "20px 10px", display: "flex", flexDirection: "column", gap: 4,
    }}>
      {STEPS.map((s) => {
        const isCurrent = activeTab === s.key;
        const isDone = stepDone[s.key];
        return (
          <button
            key={s.key}
            onClick={() => setActiveTab(s.key)}
            style={{
              background: isCurrent ? "var(--bg3)" : "transparent",
              border: isCurrent ? "1px solid var(--border2)" : "1px solid transparent",
              borderRadius: 6, padding: "7px 10px",
              cursor: "pointer", textAlign: "left", width: "100%",
              display: "flex", alignItems: "center", gap: 8,
              color: isCurrent ? "var(--accent)" : isDone ? "var(--green)" : "var(--text3)",
              fontSize: 12, fontWeight: isCurrent ? 600 : 400,
            }}
          >
            <span style={{ fontSize: 10, fontFamily: "var(--font-mono)", flexShrink: 0 }}>
              {isDone && !isCurrent ? "✓" : isCurrent ? "→" : "○"}
            </span>
            {s.label}
          </button>
        );
      })}
    </div>

    {/* Content pane */}
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 28px" }}>
      {/* existing tab content blocks here, keyed by activeTab */}
    </div>
  </div>
</>
```

- [ ] **Step 2: Remap tab content keys**

In the content pane, change all `{activeTab === "overview" && ...}` to `{activeTab === "info" && ...}`, `{activeTab === "company" && ...}` to `{activeTab === "research" && ...}`. Merge the outreach and notes tab content under `{activeTab === "apply" && ...}`.

- [ ] **Step 3: Verify job detail layout**

Navigate to a job. Confirm:
- Breadcrumb shows at top: "Applications / Role · Company"
- Left sidebar shows 5 steps with ✓/→/○ indicators
- Clicking a step switches the content pane
- All content (research, resume, cover letter, outreach) still renders correctly

- [ ] **Step 4: Commit**

```bash
git add src/components/JobDetail.jsx
git commit -m "feat: replace tab layout with checklist sidebar in job detail"
```

---

## Task 5: Correction pairs store

**Files:**
- Create: `src/lib/correctionPairs.js`
- Modify: `src/App.jsx`

- [ ] **Step 1: Create `src/lib/correctionPairs.js`**

```js
const KEY = "coop_correction_pairs";
const MAX = 50;

export function loadCorrectionPairs() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

export function saveCorrectionPairs(pairs) {
  localStorage.setItem(KEY, JSON.stringify(pairs));
}

export function addCorrectionPair(pairs, pair) {
  const next = [
    {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      ...pair,
    },
    ...pairs,
  ].slice(0, MAX);
  saveCorrectionPairs(next);
  return next;
}

// Build few-shot examples string for injection into AI prompts.
// Returns a markdown block of up to `limit` most recent bullet rewrites.
export function buildFewShotExamples(pairs, limit = 5) {
  const bulletEdits = pairs
    .filter((p) => p.type === "bullet_edit" && p.originalBullets && p.userBullets)
    .slice(0, limit);
  if (!bulletEdits.length) return "";
  const examples = bulletEdits.map((p, i) =>
    `Example ${i + 1}:\nOriginal: ${p.originalBullets[0] || ""}\nUser improved it to: ${p.userBullets[0] || ""}`
  ).join("\n\n");
  return `\nPAST USER CORRECTIONS — apply the same style and improvement pattern:\n${examples}\n`;
}

// Export all pairs as JSONL for future fine-tuning.
export function exportAsJsonl(pairs) {
  return pairs.map((p) => JSON.stringify(p)).join("\n");
}
```

- [ ] **Step 2: Load correction pairs in `src/App.jsx`**

Add import:
```js
import { loadCorrectionPairs, addCorrectionPair as appendPair } from "./lib/correctionPairs";
```

Add state in `AppInner`:
```js
const [correctionPairs, setCorrectionPairs] = useState(loadCorrectionPairs);

const addCorrectionPair = useCallback((pair) => {
  setCorrectionPairs((prev) => appendPair(prev, pair));
}, []);
```

Pass `addCorrectionPair` to `JobDetailRoute` (and down to `JobDetail`) as a prop.

- [ ] **Step 3: Commit**

```bash
git add src/lib/correctionPairs.js src/App.jsx
git commit -m "feat: add correction pairs store for AI learning"
```

---

## Task 6: Resume AI — store scores for diff display

**Files:**
- Modify: `src/lib/resumeAI.js`

The diff editor needs to show why items were excluded. Scores from `scoreEntries` already have reasons. Store them in the jobResume under `_scores`.

- [ ] **Step 1: Attach scores to jobResume output in `generateJobResume`**

In `src/lib/resumeAI.js`, find the `generateJobResume` function. After `scores = await scoreEntries(...)` is called and the result is built, before the function returns the jobResume object, add:

```js
// Attach scores for diff display (not used in resume rendering — prefixed with _)
jobResume._scores = scores;
```

The exact location is after `applyAISelection` returns and before the final `return` — find the line that does `const jobResume = applyAISelection(...)` and add:
```js
jobResume._scores = scores || {};
```

- [ ] **Step 2: Verify scores are stored**

In the browser devtools console: `JSON.parse(localStorage.getItem('coop_job_resumes'))` — after regenerating a resume, confirm the jobResume object has a `_scores` key with `experienceScores` and `projectScores`.

- [ ] **Step 3: Commit**

```bash
git add src/lib/resumeAI.js
git commit -m "feat: attach AI scores to jobResume for diff editor display"
```

---

## Task 7: Resume Diff Editor

**Files:**
- Create: `src/components/ResumeDiffEditor.jsx`
- Modify: `src/components/JobDetail.jsx`

- [ ] **Step 1: Create `src/components/ResumeDiffEditor.jsx`**

```jsx
import { useState } from "react";
import ResumeEditor from "./ResumeEditor";

function getScore(scores, id, type) {
  const list = type === "experience"
    ? scores?.experienceScores
    : scores?.projectScores;
  return (list || []).find((s) => s.id === id);
}

function BulletDiff({ original, ai, onAccept, onRevert, onEdit }) {
  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState(ai);

  if (editing) {
    return (
      <div style={{ marginTop: 6 }}>
        <textarea
          value={editVal}
          onChange={(e) => setEditVal(e.target.value)}
          style={{
            width: "100%", background: "var(--bg)", border: "1px solid var(--accent)",
            borderRadius: 4, color: "var(--text)", padding: "6px 8px",
            fontSize: 13, fontFamily: "var(--font-sans)", resize: "vertical", minHeight: 60,
          }}
        />
        <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
          <button onClick={() => { onEdit(editVal); setEditing(false); }} style={btnStyle("#3ddc8422", "#3ddc84")}>Save</button>
          <button onClick={() => setEditing(false)} style={btnStyle("var(--bg3)", "var(--text2)")}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ fontSize: 12, color: "var(--red)", textDecoration: "line-through", marginBottom: 3, opacity: 0.7 }}>
        {original}
      </div>
      <div style={{ fontSize: 12, color: "var(--green)", marginBottom: 6 }}>
        {ai}
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={onAccept} style={btnStyle("#3ddc8422", "#3ddc84")}>Accept</button>
        <button onClick={onRevert} style={btnStyle("#ff6b6b22", "var(--red)")}>Revert to original</button>
        <button onClick={() => setEditing(true)} style={btnStyle("var(--bg3)", "var(--text2)")}>Edit</button>
      </div>
    </div>
  );
}

function btnStyle(bg, color) {
  return {
    background: bg, color, border: `1px solid ${color}44`, borderRadius: 4,
    padding: "3px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer",
    fontFamily: "var(--font-sans)",
  };
}

export default function ResumeDiffEditor({
  job,
  jobResume,
  resumeData,
  onChange,
  onRegenerate,
  addCorrectionPair,
  isGenerating,
}) {
  const [showFullEditor, setShowFullEditor] = useState(false);

  if (!jobResume) {
    return (
      <div style={{ color: "var(--text2)", padding: 24 }}>
        No tailored resume yet.{" "}
        <button onClick={onRegenerate} style={{ ...btnStyle("var(--accent)", "#fff"), border: "none" }}>
          Generate with AI
        </button>
      </div>
    );
  }

  const scores = jobResume._scores || {};

  // Items included in the tailored resume
  const includedExp = jobResume.experience || [];
  const includedProj = jobResume.projects || [];

  // Items excluded: master items whose id doesn't appear as sourceId in the jobResume
  const includedExpIds = new Set(includedExp.map((e) => e.sourceId || e.id));
  const includedProjIds = new Set(includedProj.map((p) => p.sourceId || p.id));
  const excludedExp = (resumeData?.experience || []).filter((e) => !includedExpIds.has(e.id));
  const excludedProj = (resumeData?.projects || []).filter((p) => !includedProjIds.has(p.id));

  const updateItemBullets = (section, itemId, bullets) => {
    const updated = (jobResume[section] || []).map((item) =>
      (item.id === itemId || item.sourceId === itemId) ? { ...item, bullets, isEdited: true } : item
    );
    onChange({ ...jobResume, [section]: updated, isEdited: true });
  };

  const recordBulletEdit = (item, originalBullets, userBullets) => {
    addCorrectionPair?.({
      type: "bullet_edit",
      itemId: item.sourceId || item.id,
      itemType: "experience",
      jobId: job.id,
      originalBullets,
      aiBullets: item.bullets,
      userBullets,
    });
  };

  const recordInclusionOverride = (masterItem, type) => {
    addCorrectionPair?.({
      type: "inclusion_override",
      itemId: masterItem.id,
      itemType: type,
      jobId: job.id,
      originalBullets: masterItem.bullets,
      aiBullets: null,
      userBullets: null,
    });
  };

  const overrideInclude = (masterItem, section, type) => {
    recordInclusionOverride(masterItem, type);
    const cloned = JSON.parse(JSON.stringify(masterItem));
    cloned.sourceId = masterItem.id;
    cloned.id = `${masterItem.id}_override`;
    onChange({ ...jobResume, [section]: [...(jobResume[section] || []), cloned], isEdited: true });
  };

  const renderIncluded = (items, section, type) =>
    items.map((item) => {
      const master = (resumeData?.[section] || []).find((m) => m.id === (item.sourceId || item.id));
      const label = type === "experience"
        ? `${item.role || ""} — ${item.company || ""}`
        : item.name || "Project";

      return (
        <div key={item.id} style={{
          border: "1px solid var(--border)", borderRadius: 8, marginBottom: 10, overflow: "hidden",
        }}>
          <div style={{ padding: "8px 12px", background: "var(--bg2)", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{label}</span>
            <span style={{ fontSize: 11, color: "var(--green)", fontWeight: 600 }}>Included ✓</span>
          </div>
          <div style={{ padding: "10px 12px" }}>
            {(item.bullets || []).map((aiBullet, i) => {
              const origBullet = master?.bullets?.[i] || master?.bullets?.[0] || "";
              const changed = aiBullet !== origBullet;
              if (!changed) return (
                <div key={i} style={{ fontSize: 12, color: "var(--text2)", padding: "3px 0" }}>• {aiBullet}</div>
              );
              return (
                <BulletDiff
                  key={i}
                  original={origBullet}
                  ai={aiBullet}
                  onAccept={() => {/* already accepted — no-op */}}
                  onRevert={() => {
                    const newBullets = [...item.bullets];
                    newBullets[i] = origBullet;
                    updateItemBullets(section, item.id, newBullets);
                  }}
                  onEdit={(val) => {
                    const newBullets = [...item.bullets];
                    newBullets[i] = val;
                    updateItemBullets(section, item.id, newBullets);
                    recordBulletEdit(item, master?.bullets || [], newBullets);
                  }}
                />
              );
            })}
          </div>
        </div>
      );
    });

  const renderExcluded = (items, section, type) => {
    if (!items.length) return null;
    return items.map((item) => {
      const score = getScore(scores, item.id, type);
      const label = type === "experience"
        ? `${item.role || ""} — ${item.company || ""}`
        : item.name || "Project";
      return (
        <div key={item.id} style={{
          border: "1px solid var(--border)", borderRadius: 8, marginBottom: 8, overflow: "hidden", opacity: 0.7,
        }}>
          <div style={{ padding: "8px 12px", background: "var(--bg)", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: "var(--text2)" }}>{label}</span>
            <span style={{ fontSize: 11, color: "var(--red)" }}>Excluded ✗</span>
          </div>
          <div style={{ padding: "8px 12px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
            <span style={{ fontSize: 11, color: "var(--text3)", fontStyle: "italic", flex: 1 }}>
              {score?.reason || "AI determined this was less relevant to this role."}
            </span>
            <button
              onClick={() => overrideInclude(item, section, type)}
              style={btnStyle("var(--bg3)", "var(--text2)")}
            >
              Include anyway
            </button>
          </div>
        </div>
      );
    });
  };

  if (showFullEditor) {
    return (
      <div>
        <button onClick={() => setShowFullEditor(false)} style={{ ...btnStyle("var(--bg3)", "var(--text2)"), marginBottom: 16 }}>
          ← Back to diff view
        </button>
        {/* ResumeEditor is imported at top of file */}
        <ResumeEditor job={job} jobResume={jobResume} resumeData={resumeData} onChange={onChange} onRegenerate={onRegenerate} isGenerating={isGenerating} />
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 16, fontWeight: 700 }}>Tailored Resume</div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onRegenerate} disabled={isGenerating} style={btnStyle("var(--bg3)", "var(--accent)")}>
            {isGenerating ? "Generating…" : "⟳ Regenerate"}
          </button>
          <button onClick={() => setShowFullEditor(true)} style={btnStyle("var(--bg3)", "var(--text2)")}>
            Full editor
          </button>
        </div>
      </div>

      {(includedExp.length > 0 || includedProj.length > 0) && (
        <>
          <div style={{ fontSize: 11, color: "var(--text3)", letterSpacing: "0.5px", fontWeight: 600, textTransform: "uppercase", marginBottom: 10 }}>
            Included
          </div>
          {renderIncluded(includedExp, "experience", "experience")}
          {renderIncluded(includedProj, "projects", "project")}
        </>
      )}

      {(excludedExp.length > 0 || excludedProj.length > 0) && (
        <>
          <div style={{ fontSize: 11, color: "var(--text3)", letterSpacing: "0.5px", fontWeight: 600, textTransform: "uppercase", margin: "16px 0 10px" }}>
            Excluded by AI
          </div>
          {renderExcluded(excludedExp, "experience", "experience")}
          {renderExcluded(excludedProj, "projects", "project")}
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Wire ResumeDiffEditor into JobDetail**

In `src/components/JobDetail.jsx`, import `ResumeDiffEditor` and replace the resume tab content block (`{activeTab === "resume" && ...}`) with:

```jsx
{activeTab === "resume" && (
  <ResumeDiffEditor
    job={job}
    jobResume={jobResume}
    resumeData={resumeData}
    onChange={onSaveJobResume}
    onRegenerate={onGenerateResume}
    addCorrectionPair={addCorrectionPair}
    isGenerating={isAutoGenerating}
  />
)}
```

Pass `addCorrectionPair` as a prop to `JobDetail` and thread it through from `App.jsx`.

- [ ] **Step 3: Verify diff editor**

Navigate to a job with a generated resume. Confirm:
- Included items show original (struck through) vs AI bullet (green)
- Accept / Revert / Edit actions work
- Excluded items show with AI reason and "Include anyway" button
- "Full editor" button switches to the old `ResumeEditor`
- "⟳ Regenerate" triggers new generation

- [ ] **Step 4: Commit**

```bash
git add src/components/ResumeDiffEditor.jsx src/components/JobDetail.jsx src/App.jsx
git commit -m "feat: add resume diff editor with AI correction learning"
```

---

## Task 8: Cover Letter — intent picker + paragraph review + editor

**Files:**
- Create: `src/lib/coverLetterDefaults.js`
- Modify: `src/components/CoverLetterPdfPane.jsx`
- Modify: `src/lib/coverLetterAI.js`

- [ ] **Step 1: Create `src/lib/coverLetterDefaults.js`**

```js
const KEY = "coop_cl_defaults";

const DEFAULTS = { tone: "confident", focus: "projects" };

export function loadCoverLetterDefaults() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveCoverLetterDefaults(d) {
  localStorage.setItem(KEY, JSON.stringify(d));
}

export const TONES = [
  { key: "confident", label: "Confident" },
  { key: "casual",    label: "Casual" },
  { key: "formal",    label: "Formal" },
];

export const FOCUSES = [
  { key: "skills",   label: "Skills" },
  { key: "projects", label: "Projects" },
  { key: "story",    label: "Story" },
];
```

- [ ] **Step 2: Parse cover letter body into paragraphs**

Add this helper at the top of `CoverLetterPdfPane.jsx`:

```js
function parseParagraphs(text) {
  if (!text) return [];
  return text
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((text, i) => {
      const labels = ["Opening", "Body", "Body", "Closing"];
      return { id: i, label: labels[Math.min(i, labels.length - 1)], text };
    });
}

function detectWeakness(text) {
  const vague = ["various", "many", "several", "experience with", "enjoy working", "passionate about", "I am a"];
  return vague.some((phrase) => text.toLowerCase().includes(phrase.toLowerCase()));
}
```

- [ ] **Step 3: Add intent picker state and UI to `CoverLetterPdfPane.jsx`**

At the top of the component, add:
```js
import { loadCoverLetterDefaults, saveCoverLetterDefaults, TONES, FOCUSES } from "../lib/coverLetterDefaults";

// Inside component:
const [clDefaults, setClDefaults] = useState(loadCoverLetterDefaults);
const [paragraphReview, setParagraphReview] = useState(false);

const updateDefault = (key, val) => {
  const next = { ...clDefaults, [key]: val };
  setClDefaults(next);
  saveCoverLetterDefaults(next);
};
```

Insert the intent picker **above** the Generate button:

```jsx
{/* Tone row */}
<div style={{ marginBottom: 12 }}>
  <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>Tone</div>
  <div style={{ display: "flex", gap: 6 }}>
    {TONES.map((t) => (
      <button
        key={t.key}
        onClick={() => updateDefault("tone", t.key)}
        style={{
          padding: "5px 12px", borderRadius: 5, fontSize: 12, fontWeight: 500, cursor: "pointer",
          fontFamily: "var(--font-sans)",
          background: clDefaults.tone === t.key ? "var(--bg3)" : "transparent",
          border: `1px solid ${clDefaults.tone === t.key ? "var(--accent)" : "var(--border)"}`,
          color: clDefaults.tone === t.key ? "var(--accent)" : "var(--text3)",
        }}
      >{t.label}</button>
    ))}
  </div>
</div>

{/* Focus row */}
<div style={{ marginBottom: 16 }}>
  <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>Focus</div>
  <div style={{ display: "flex", gap: 6 }}>
    {FOCUSES.map((f) => (
      <button
        key={f.key}
        onClick={() => updateDefault("focus", f.key)}
        style={{
          padding: "5px 12px", borderRadius: 5, fontSize: 12, fontWeight: 500, cursor: "pointer",
          fontFamily: "var(--font-sans)",
          background: clDefaults.focus === f.key ? "var(--bg3)" : "transparent",
          border: `1px solid ${clDefaults.focus === f.key ? "var(--accent)" : "var(--border)"}`,
          color: clDefaults.focus === f.key ? "var(--accent)" : "var(--text3)",
        }}
      >{f.label}</button>
    ))}
  </div>
</div>
```

- [ ] **Step 4: Pass tone/focus to the generate function**

Find where `generateCoverLetter(...)` is called in `CoverLetterPdfPane.jsx`. Pass the defaults as an extra argument:

```js
await generateCoverLetter(resumeData, jobResumeData, job, onProgress, clDefaults);
```

In `src/lib/coverLetterAI.js`, update the `generateCoverLetter` signature to accept and use defaults:

```js
export async function generateCoverLetter(resumeData, jobResumeData, job, onProgress, clDefaults = {}) {
  const tone = clDefaults.tone || "confident";
  const focus = clDefaults.focus || "projects";
  // Add to the main generation prompt (find the system/user prompt construction):
  // Append to the prompt instructions:
  // `\nTONE: Write in a ${tone} tone.\nFOCUS: Emphasize the candidate's ${focus === "projects" ? "personal projects and side work" : focus === "skills" ? "technical skills and tools" : "career story and motivations"}.`
}
```

Find the cover letter prompt string in `coverLetterAI.js` and append:
```
Tone instruction: Write in a ${tone} tone — ${tone === "confident" ? "assertive, direct, no hedging" : tone === "casual" ? "conversational and warm, not overly formal" : "professional and structured"}.
Focus instruction: Emphasize the candidate's ${focus === "projects" ? "personal and side projects above work experience where relevant" : focus === "skills" ? "specific technical skills and tools matching the job" : "career journey, motivations, and why this role fits their path"}.
```

- [ ] **Step 5: Add paragraph review UI**

`CoverLetterPdfPane.jsx` already tracks the editable cover letter body in a local state variable (look for a `useState` holding the cover letter text — it's used by the existing textarea). Call that variable `editedBody` below; rename it in the component if needed.

Add these helpers and state at the top of `CoverLetterPdfPane.jsx`:

```js
const tabBtnStyle = (active) => ({
  padding: "5px 12px", borderRadius: 5, fontSize: 12, fontWeight: 500, cursor: "pointer",
  fontFamily: "var(--font-sans)",
  background: active ? "var(--bg3)" : "transparent",
  border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
  color: active ? "var(--accent)" : "var(--text3)",
});

const clBtnStyle = (bg, color) => ({
  background: bg, color, border: `1px solid ${color}44`, borderRadius: 4,
  padding: "3px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer",
  fontFamily: "var(--font-sans)",
});

// Inside component:
const [rewritingParaId, setRewritingParaId] = useState(null);

const rewriteParagraph = async (para) => {
  setRewritingParaId(para.id);
  const prompt = `Rewrite only this paragraph of a cover letter. Return only the rewritten paragraph — no intro, no explanation, no quotes.

Tone: ${clDefaults.tone}
Focus: ${clDefaults.focus}
Job: ${job.role} at ${job.company}
Current paragraph (${para.label}):
${para.text}`;
  try {
    const { callOllama } = await import("../lib/ollama");
    const base = localStorage.getItem("coop_ollama_base") || "http://localhost:11434";
    const model = localStorage.getItem("coop_ollama_model") || "deepseek-r1:latest";
    const result = await callOllama(base, model, prompt);
    const rewritten = result.trim();
    // Replace the paragraph in editedBody
    setEditedBody((prev) => {
      const paras = parseParagraphs(prev || job.coverLetter);
      paras[para.id] = { ...paras[para.id], text: rewritten };
      return paras.map((p) => p.text).join("\n\n");
    });
  } catch (e) {
    console.error("Paragraph rewrite failed:", e);
  } finally {
    setRewritingParaId(null);
  }
};
```

Note: `setEditedBody` must be the setter for the existing cover letter body state. Rename if needed to match the actual variable name in the component.

After the cover letter body is generated (when `job.coverLetter` exists), add a tab toggle above the existing textarea:

```jsx
{job.coverLetter && (
  <div style={{ marginBottom: 12, display: "flex", gap: 8 }}>
    <button onClick={() => setParagraphReview(false)} style={tabBtnStyle(!paragraphReview)}>Full Editor</button>
    <button onClick={() => setParagraphReview(true)} style={tabBtnStyle(paragraphReview)}>Paragraph Review</button>
  </div>
)}
```

When `paragraphReview` is true, render paragraph blocks instead of the full textarea:

```jsx
{paragraphReview ? (
  <div>
    {parseParagraphs(editedBody || job.coverLetter).map((para) => {
      const weak = detectWeakness(para.text);
      const isRewriting = rewritingParaId === para.id;
      return (
        <div key={para.id} style={{
          border: `1px solid ${weak ? "var(--yellow)" : "var(--green)"}33`,
          borderRadius: 7, overflow: "hidden", marginBottom: 10,
          background: weak ? "#2e2a1a" : "#1a2e1a",
        }}>
          <div style={{ padding: "7px 12px", borderBottom: `1px solid ${weak ? "var(--yellow)" : "var(--green)"}33`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: weak ? "var(--yellow)" : "var(--green)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              {para.label} {weak ? "— too vague ⚠" : "✓"}
            </span>
            <button
              onClick={() => rewriteParagraph(para)}
              disabled={isRewriting}
              style={clBtnStyle("var(--bg)", "var(--accent)")}
            >
              {isRewriting ? "Rewriting…" : "⟳ Rewrite"}
            </button>
          </div>
          <div style={{ padding: "10px 12px", fontSize: 13, color: "var(--text2)", lineHeight: 1.6 }}>
            {para.text}
          </div>
        </div>
      );
    })}
  </div>
) : (
  /* existing textarea full editor — leave unchanged */
)}
```

- [ ] **Step 6: Verify cover letter flow**

Generate a cover letter for a job. Confirm:
- Tone/Focus pickers appear before Generate button
- After generation, "Paragraph Review" tab shows paragraphs with green/yellow indicators
- "Full Editor" tab shows the existing textarea
- Rewrite button on a paragraph replaces just that paragraph

- [ ] **Step 7: Commit**

```bash
git add src/lib/coverLetterDefaults.js src/components/CoverLetterPdfPane.jsx src/lib/coverLetterAI.js
git commit -m "feat: cover letter intent picker, paragraph review, and full editor toggle"
```

---

## Task 9: Scout — resume match scoring + Suggested section

**Files:**
- Create: `src/lib/scoutMatch.js`
- Modify: `src/components/Scout.jsx`

- [ ] **Step 1: Create `src/lib/scoutMatch.js`**

```js
// Extract a flat set of skill terms from the user's master resume.
export function extractResumeSkills(resumeData) {
  if (!resumeData) return new Set();
  const terms = new Set();
  const add = (val) => {
    if (typeof val === "string" && val.trim()) terms.add(val.trim().toLowerCase());
  };

  // Skills section
  const { technical = [], languages = [], frameworks = [], tools = [] } = resumeData.skills || {};
  [...technical, ...languages, ...frameworks, ...tools].forEach(add);

  // Experience tags + skills
  (resumeData.experience || []).forEach((e) => {
    (e.tags || []).forEach(add);
    (e.skills || []).forEach(add);
  });

  // Project technologies + tags
  (resumeData.projects || []).forEach((p) => {
    (p.technologies || []).forEach(add);
    (p.tags || []).forEach(add);
  });

  return terms;
}

// Score a scout job against the user's skill set.
// Returns 0–100.
export function scoreJobMatch(job, resumeSkills) {
  if (!resumeSkills.size) return 0;

  // Collect job skill terms from role title + any skills/requirements fields the scout API returns
  const jobTerms = [];
  if (job.role) jobTerms.push(...job.role.toLowerCase().split(/\W+/));
  if (job.title) jobTerms.push(...job.title.toLowerCase().split(/\W+/));
  (job.skills || []).forEach((s) => jobTerms.push(s.toLowerCase()));
  (job.requirements || []).forEach((r) => jobTerms.push(...r.toLowerCase().split(/\W+/)));

  if (!jobTerms.length) return 0;

  const uniqueJobTerms = [...new Set(jobTerms.filter((t) => t.length > 2))];
  const matched = uniqueJobTerms.filter((t) => resumeSkills.has(t));
  return Math.round((matched.length / Math.min(uniqueJobTerms.length, 20)) * 100);
}

// Auto-suggest keywords from resume skills (for Scout keyword seeding).
export function suggestKeywordsFromResume(resumeData, existingKeywords = []) {
  const skills = extractResumeSkills(resumeData);
  const existing = new Set(existingKeywords.map((k) => (k.term || k).toLowerCase()));
  return [...skills]
    .filter((s) => !existing.has(s) && s.length > 2)
    .slice(0, 15);
}
```

- [ ] **Step 2: Add `resumeData` prop to Scout and wire match scoring**

`Scout.jsx` already receives `applications` and `onScoutAdd`. Add `resumeData` (already passed from `App.jsx` in Task 2).

At the top of the Scout component, add:
```js
import { extractResumeSkills, scoreJobMatch, suggestKeywordsFromResume } from "../lib/scoutMatch";

// Inside component:
const resumeSkills = useMemo(() => extractResumeSkills(resumeData), [resumeData]);
```

- [ ] **Step 3: Auto-populate keywords on mount**

In Scout's `useEffect` that loads keywords (already exists), after keywords load, check if any are tagged `fromResume: false` or if the keyword list is empty, and add resume-suggested ones:

```js
useEffect(() => {
  getKeywords().then((kws) => {
    setKeywords(kws);
    // Auto-seed from resume if none exist yet
    if (kws.length === 0 && resumeData) {
      const suggestions = suggestKeywordsFromResume(resumeData, kws);
      suggestions.slice(0, 8).forEach((term) => addKeyword(term));
    }
  }).catch(() => {});
}, [resumeData]);
```

- [ ] **Step 4: Add "Suggested for you" section**

In the Scout component, after `jobs` loads, compute scored results:
```js
const scoredJobs = useMemo(() => {
  if (!jobs?.length || !resumeSkills.size) return [];
  return [...jobs]
    .map((j) => ({ ...j, _matchScore: scoreJobMatch(j, resumeSkills) }))
    .filter((j) => j._matchScore > 0)
    .sort((a, b) => b._matchScore - a._matchScore)
    .slice(0, 5);
}, [jobs, resumeSkills]);
```

Add this section **above** the existing jobs list in Scout's render:
```jsx
{scoredJobs.length > 0 && (
  <div style={{ marginBottom: 24 }}>
    <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 10 }}>
      Suggested for you
    </div>
    {scoredJobs.map((job) => (
      <div key={job.id} style={{
        border: "1px solid var(--accent)33", borderRadius: 7, padding: "10px 14px",
        marginBottom: 6, background: "var(--bg2)", display: "flex", alignItems: "center", gap: 12,
      }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: 13 }}>{job.role || job.title}</div>
          <div style={{ fontSize: 12, color: "var(--text2)" }}>{job.company}</div>
        </div>
        <div style={{
          fontSize: 11, fontWeight: 700, fontFamily: "var(--font-mono)",
          color: job._matchScore >= 60 ? "var(--green)" : job._matchScore >= 30 ? "var(--yellow)" : "var(--text3)",
        }}>
          {job._matchScore}% match
        </div>
        <button onClick={() => onScoutAdd(job)} style={{ ...btnStyle("var(--accent)", "#fff"), border: "none", fontSize: 11 }}>
          Add
        </button>
      </div>
    ))}
  </div>
)}
```

- [ ] **Step 5: Verify Scout**

Open the Scout page with the backend server running. Confirm:
- "Suggested for you" section appears when there are scanned jobs
- Jobs show a match percentage
- Keywords are auto-populated from resume skills if the keyword list was empty

- [ ] **Step 6: Commit**

```bash
git add src/lib/scoutMatch.js src/components/Scout.jsx
git commit -m "feat: Scout resume-based job matching and auto-keyword seeding"
```

---

## Task 10: Settings — PDF typography defaults

**Files:**
- Create: `src/lib/pdfTypography.js`
- Modify: `src/components/Settings.jsx`
- Modify: `src/lib/coverLetterPdfDoc.js` (or wherever `@react-pdf/renderer` styles are defined)

- [ ] **Step 1: Create `src/lib/pdfTypography.js`**

```js
const KEY = "coop_pdf_typography";

export const PDF_FONTS = [
  { key: "helvetica",   label: "Helvetica" },
  { key: "times-roman", label: "Times New Roman" },
  { key: "courier",     label: "Courier" },
];

export const PDF_FONT_SIZES = [
  { key: 10, label: "10pt" },
  { key: 11, label: "11pt" },
  { key: 12, label: "12pt" },
];

export const PDF_LINE_SPACINGS = [
  { key: 1.0,  label: "Compact (1.0)" },
  { key: 1.15, label: "Normal (1.15)" },
  { key: 1.5,  label: "Relaxed (1.5)" },
];

export const PDF_MARGINS = [
  { key: "narrow", label: "Narrow",  value: 28 },
  { key: "normal", label: "Normal",  value: 40 },
  { key: "wide",   label: "Wide",    value: 56 },
];

const DEFAULTS = {
  font: "helvetica",
  fontSize: 11,
  lineSpacing: 1.15,
  margins: "normal",
};

export function loadPdfTypography() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePdfTypography(settings) {
  localStorage.setItem(KEY, JSON.stringify(settings));
}

export function getPdfMarginValue(settings) {
  return PDF_MARGINS.find((m) => m.key === settings.margins)?.value ?? 40;
}
```

Note: `@react-pdf/renderer` only supports built-in fonts (Helvetica, Times-Roman, Courier) or registered custom fonts. The font keys map to these built-in names.

- [ ] **Step 2: Add typography section to `Settings.jsx`**

Import and add at the bottom of the Settings component:

```js
import {
  loadPdfTypography, savePdfTypography,
  PDF_FONTS, PDF_FONT_SIZES, PDF_LINE_SPACINGS, PDF_MARGINS
} from "../lib/pdfTypography";

// Inside component state:
const [pdfTypo, setPdfTypo] = useState(loadPdfTypography);

const updatePdfTypo = (key, val) => {
  const next = { ...pdfTypo, [key]: val };
  setPdfTypo(next);
  savePdfTypography(next);
};
```

Add this section inside the Settings return, after the existing Ollama section:

```jsx
<div style={{ marginTop: 32 }}>
  <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Resume Export</div>
  <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 20 }}>
    Typography settings applied when exporting your resume as PDF.
  </div>

  {[
    { label: "Font",         key: "font",        options: PDF_FONTS,         valKey: "key" },
    { label: "Font size",    key: "fontSize",    options: PDF_FONT_SIZES,    valKey: "key" },
    { label: "Line spacing", key: "lineSpacing",  options: PDF_LINE_SPACINGS, valKey: "key" },
    { label: "Margins",      key: "margins",      options: PDF_MARGINS,       valKey: "key" },
  ].map(({ label, key, options }) => (
    <div key={key} style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 11, color: "var(--text3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {options.map((opt) => (
          <button
            key={opt.key}
            onClick={() => updatePdfTypo(key, opt.key)}
            style={{
              padding: "5px 12px", borderRadius: 5, fontSize: 12, fontWeight: 500, cursor: "pointer",
              fontFamily: "var(--font-sans)",
              background: pdfTypo[key] === opt.key ? "var(--bg3)" : "transparent",
              border: `1px solid ${pdfTypo[key] === opt.key ? "var(--accent)" : "var(--border)"}`,
              color: pdfTypo[key] === opt.key ? "var(--accent)" : "var(--text3)",
            }}
          >{opt.label}</button>
        ))}
      </div>
    </div>
  ))}
</div>
```

- [ ] **Step 3: Apply typography to PDF export**

In `src/lib/coverLetterPdfDoc.js` (the file using `@react-pdf/renderer`), import and apply the typography settings wherever font/size/spacing is defined in the StyleSheet:

```js
import { loadPdfTypography, getPdfMarginValue } from "./pdfTypography";

// Call at render time (inside the Document component or the export function):
const typo = loadPdfTypography();
const marginVal = getPdfMarginValue(typo);

// Update the StyleSheet.create() call to use typo values:
const styles = StyleSheet.create({
  page: {
    fontFamily: typo.font === "helvetica" ? "Helvetica"
              : typo.font === "times-roman" ? "Times-Roman"
              : "Courier",
    fontSize: typo.fontSize,
    lineHeight: typo.lineSpacing,
    padding: marginVal,
    // ... rest of existing styles
  },
  // ... rest unchanged
});
```

If there is also a resume PDF export in `PdfResumePane.jsx` or similar, apply the same `typo` values there too. Find the StyleSheet definition in that file and update it the same way.

- [ ] **Step 4: Verify PDF typography**

Go to Settings, change font to "Times New Roman" and font size to 12pt. Export a resume or cover letter PDF. Confirm the PDF reflects the new settings.

- [ ] **Step 5: Commit**

```bash
git add src/lib/pdfTypography.js src/components/Settings.jsx src/lib/coverLetterPdfDoc.js
git commit -m "feat: PDF typography defaults — font, size, line spacing, margins"
```

---

## Task 11: Add Job — improved extraction prompt

**Files:**
- Modify: `src/components/AddJob.jsx`

- [ ] **Step 1: Replace the extraction prompt in `AddJob.jsx`**

Find the `const prompt = \`Parse this job posting...\`` string (around line 37). Replace the entire prompt with:

```js
const prompt = `Parse this job posting and return ONLY valid JSON — no commentary, no markdown fences.

OUTPUT SCHEMA:
{
  "role": "exact job title from the posting",
  "location": "city, country or Remote",
  "jobType": "Full-time | Part-time | Co-op | Internship | Contract",
  "deadline": "YYYY-MM-DD or empty string",
  "requirements": ["hard requirement 1", ...],
  "preferredSkills": ["preferred skill 1", ...],
  "skillClusters": {
    "Networking": [], "Security": [], "Deployment": [], "Automation": [], "Other": []
  },
  "skills": ["skill1", "skill2"],
  "roleVibe": [],
  "networking": {
    "recruiters": [{"name": "...", "title": "..."}],
    "alumni": [{"name": "...", "school": "...", "role": "..."}]
  },
  "techStack": { "hardware": [], "software": [], "languages": [] },
  "workAuth": "",
  "compensation": "",
  "gpa": "",
  "timeline": "",
  "website": ""
}

FIELD RULES:
role: Extract the exact job title. If multiple are listed, take the primary one.
location: City and country (e.g. "Toronto, Canada") or "Remote" or "Hybrid — Toronto". Empty string if not mentioned.
jobType: One of Full-time, Part-time, Co-op, Internship, Contract. Default to "Co-op" if the posting mentions co-op or work term.
deadline: Application deadline in YYYY-MM-DD format. Empty string if not found.
requirements: Hard qualifications ONLY — minimum GPA, required certifications, mandatory degree. Each item is a complete sentence.
preferredSkills: Technologies and skills listed as "preferred", "nice to have", "asset", or "plus". Separate from requirements.
skills: ALL explicitly named technologies and tools (both required and preferred) as a flat array of short strings.
skillClusters: Required/must-have skills only, categorized: Networking (protocols, VPN, LAN/WAN), Security (compliance, IAM, SIEM), Deployment (CI/CD, Docker, cloud), Automation (scripting, PowerShell, Bash), Other (everything else).
roleVibe: 3–6 short phrases describing culture/pace. Use exact wording from posting.
networking: Only people EXPLICITLY named in the posting text — recruiters, alumni, named team members.
techStack: All named technologies split by type.
workAuth: Work authorization requirement if stated. Empty string otherwise.
compensation: Pay rate or salary range. Empty string if not mentioned.
gpa: GPA requirement. Empty string if not mentioned.
timeline: Work term date range. Empty string if not mentioned.
website: Company's official website URL if inferrable. Empty string otherwise.

JOB POSTING:
Role: ${role || "Software role"} at ${company || "a company"}
${rawDescription}`;
```

Note: This adds `role`, `location`, `jobType`, `deadline`, and `preferredSkills` as explicit fields. Make sure the code that reads the parsed result in `AddJob.jsx` handles these new fields — add them to the form state and display in the form if they aren't already.

- [ ] **Step 2: Store new fields in application object**

In `AddJob.jsx`, after parsing, ensure `role`, `location`, `jobType`, `deadline`, and `preferredSkills` are read from the parsed result and set in form state. Find where `setForm(...)` is called after parsing and add:

```js
setForm((prev) => ({
  ...prev,
  role: parsed.role || prev.role || "",
  location: parsed.location || prev.location || "",
  jobType: parsed.jobType || prev.jobType || "",
  deadline: parsed.deadline || prev.deadline || "",
  skills: parsed.skills || prev.skills || [],
  // existing fields...
}));
```

- [ ] **Step 3: Verify improved extraction**

Paste a real job description into Add Job. Confirm:
- Role title is extracted correctly
- Location is parsed
- Deadline field populates if mentioned in the posting
- `preferredSkills` are separated from required skills

- [ ] **Step 4: Commit**

```bash
git add src/components/AddJob.jsx
git commit -m "feat: improve Add Job extraction — role, location, deadline, preferred skills"
```

---

## Final verification

- [ ] Run `npm run lint` — fix any errors

```bash
cd "/home/sourish/Documents/Development/Obsidian/Second Brain/wiki/personal/projects/coop-tracker"
npm run lint
```

- [ ] Full manual smoke test:
  1. Add a new job via the form
  2. Open job detail — verify checklist sidebar, breadcrumb
  3. Go to Resume step — generate, verify diff editor shows included/excluded items
  4. Edit a bullet — verify correction pair is saved (`localStorage.getItem('coop_correction_pairs')`)
  5. Go to Cover Letter step — set tone/focus, generate, switch to paragraph review
  6. Open Scout — verify "Suggested for you" section appears
  7. Open Settings — change PDF font, export a cover letter PDF, verify font changed

- [ ] Final commit

```bash
git add -A
git commit -m "chore: final lint fixes and smoke test verification"
```
