# CoopTracker UI Redesign — Design Spec
**Date:** 2026-05-27  
**Status:** Approved for implementation planning

---

## Problem

The app is a passive tracker when it needs to be an active workflow guide. Core friction points:

- No indication of which jobs have been worked through vs just added
- No per-job prep progress visibility (resume done? cover letter done? applied?)
- Job detail navigation is hard — tabs bury content, no sense of what's left to do
- Resume editing is tedious; AI output quality is inconsistent
- Cover letter generation quality is poor with no way to guide it upfront
- Scout requires manual keyword setup; doesn't use the user's actual skills
- The whole UI feels generic ("AI-generated aesthetic")

---

## Visual Foundation

- **Primary font:** Inter (weights 400–800) for all UI text
- **Monospace font:** Space Mono — kept only for numbers, timestamps, and IDs
- **Background:** `#0d0d10` deep dark
- **Accent:** Purple (`#7c6bff`) → Cyan (`#48cae4`) gradient — used **only** on:
  - Status badges (Applied, Phone Screen, etc.)
  - Progress strip segments when complete
  - Primary CTA buttons
  - Nowhere else — no gradient backgrounds, cards, or decorative use
- **Borders:** `#1e1e24` subtle, used consistently on cards and dividers
- **Card background:** `#111318`

---

## App Shell — Top Navigation

A persistent horizontal top nav bar present on every page.

```
[ CoopHunt ]   Applications   Resume   Scout   Settings        [ + Add Job ]
```

- Fixed height ~40px, `#0a0a0d` background, `#1a1a22` bottom border
- Active nav item: colored text + 2px bottom border in accent purple
- "+ Add Job" button: purple background, top-right, always visible
- On job detail pages, a **breadcrumb row** appears below the nav:
  `Applications / SWE Intern · Shopify`
  This row is `#0a0a0d` background, `#1a1a22` bottom border, smaller text

---

## Dashboard

### Layout
A flat scrollable list of job cards. No kanban columns.

### Stats row
Above the list: compact stat chips showing counts for Saved / Applied / Phone Screen / Interview / Offer. No elaborate stat cards — small, inline.

### Job card anatomy
Each card contains:
- Company logo (or initial fallback)
- Role title (bold) + Company · Location
- Deadline — shown in warning color if within 3 days
- Status badge (gradient on active statuses, muted border on Saved/Rejected)
- **3-segment prep strip**: Resume · Cover Letter · Applied
  - Empty segments: `#1e1e28` muted bar
  - Complete segments: gradient bar (purple→cyan)
- Time added (Space Mono, muted)

Cards with urgent deadlines get a subtle warning border highlight.

Clicking a card opens the job detail page.

---

## Job Detail Page

### Layout
Full-width two-column layout:
- **Left column (~120px):** Checklist sidebar
- **Right column (flex):** Content pane

Top nav + breadcrumb remain visible.

### Checklist sidebar
Steps listed vertically with state indicators:
- `✓` green — completed
- `→` purple highlight — current active step
- `○` muted — not started yet

Steps (in order, all freely navigable — no forced linear lock):
1. Job Info
2. Research
3. Resume
4. Cover Letter
5. Apply

Clicking any step navigates to it in the content pane.

### Content pane
Renders the active step's UI. Each step:

**Job Info** — read-only summary of role, company, location, description, requirements, skills, URL, deadline. Edit button opens the Add Job form pre-filled.

**Research** — AI-generated company research and job description digest. Regenerate button. Read + edit.

**Resume** — see Resume Editor section below.

**Cover Letter** — see Cover Letter section below.

**Apply** — checklist to mark application submitted, update status, add notes. Link to job URL.

---

## Resume Editor

Lives inside the Resume step of job detail.

### Diff review interface
The AI generates a tailored resume by selecting items from the master resume and rewriting bullets. The editor shows each decision:

**Per item (experience or project):**
- Header row: item name + "Included ✓" or "Excluded ✗" with AI's reasoning shown inline
- If included: original bullet(s) struck through in red, AI-rewritten bullet(s) in green below
- Action row: **Accept** · **Revert to original** · **Edit manually**
- If excluded: reasoning shown + **Override: Include** button

**Corrections as learning data:**
Every time the user edits a bullet or overrides an inclusion/exclusion decision, a correction pair is stored:
```json
{
  "type": "bullet_rewrite" | "inclusion_override" | "exclusion_override",
  "original": "...",
  "userVersion": "...",
  "jobId": "...",
  "timestamp": "..."
}
```
Stored in `localStorage` under `coop_correction_pairs`. On next resume generation, recent correction pairs are injected as few-shot examples in the prompt. Data structure is designed to be exportable for fine-tuning later.

---

## Cover Letter

Lives inside the Cover Letter step of job detail.

Three sub-sections in sequence, but all accessible at any time:

### 1. Intent picker
Before or after generating — settings that constrain the AI:

**Tone** (pick one): Confident · Casual · Formal  
**Focus** (pick one): Skills · Projects · Story

Saved to `localStorage` as defaults (`coop_cl_defaults`). Pre-selected on every new job.

### 2. Paragraph review
After generating, the cover letter is broken into paragraphs (Opening, Body 1, Body 2, Closing). Each paragraph has:
- Quality indicator: green (good) or yellow (flagged as vague/weak)
- AI's flag reason shown inline when yellow
- Actions: **Keep** · **Edit inline** · **Rewrite with AI**

Paragraph rewrites feed the correction pairs store (same mechanism as resume).

### 3. Full editor
A plain textarea always accessible below the paragraph review. Editing here is the source of truth — paragraph review reflects the current editor state.

---

## Scout

### Suggested for you (new)
A ranked section at the top of the Scout page:
- Jobs from the existing scanner ranked by **resume match score**
- Score computed by comparing job skills/requirements against the user's master resume skills, experience tags, and project technologies
- Shown as a percentage or simple high/medium/low label

### Auto-populated keywords (new)
On first Scout visit (or when master resume is updated), keywords are auto-extracted from:
- `skills.technical`, `skills.frameworks`, `skills.tools`
- Experience and project `tags[]` and `skills[]`

Auto-extracted keywords are added to the existing keyword list as suggestions (marked with a "from resume" badge). User can toggle them on/off or delete them. Manual keywords still supported.

### Rest of Scout
Unchanged in function — company list, keyword list, scan results, ATS badges.

---

## Settings — PDF Typography Defaults

New section in Settings: **Resume Export**

Options:
- Font family (e.g. Inter, Garamond, Georgia, Times New Roman — curated list)
- Font size (10pt / 11pt / 12pt)
- Line spacing (1.0 / 1.15 / 1.5)
- Margins (Narrow / Normal / Wide)

Saved to `localStorage` under `coop_pdf_typography`. Applied whenever a resume PDF is exported.

---

## Add Job — Improved Extraction

The job description extraction (from pasted text or URL) should be improved to more reliably parse:
- Role title
- Required vs preferred skills (separate arrays)
- Location and job type
- Application deadline

Improvement approach: refine the Ollama extraction prompt to explicitly request structured JSON output with these fields, with stricter field definitions.

---

## Data Considerations

### Correction pairs store
```
localStorage key: coop_correction_pairs
Shape: CorrectionPair[]
Max stored: 50 most recent (oldest evicted)
Export format: JSONL — one pair per line
```
Designed for future fine-tuning: each pair has enough context (original, user version, job context) to construct a training example.

### New localStorage keys introduced
| Key | Purpose |
|-----|---------|
| `coop_correction_pairs` | Resume + cover letter learning data |
| `coop_cl_defaults` | Cover letter tone/focus defaults |
| `coop_pdf_typography` | PDF export typography settings |

---

## Out of Scope

- Batch applying (noted as future desire — not in this redesign)
- Real model fine-tuning (correction pairs are stored ready for it, but fine-tuning pipeline not built now)
- Post-application tracking redesign (phone screen, interview, offer flow left as-is)
- Mobile layout
