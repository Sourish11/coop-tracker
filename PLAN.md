# CoopHunt — Build Plan

## What's Done (Day 1)

### Core App Infrastructure
- React + Vite scaffold with local storage persistence
- Sidebar navigation with live application stats
- Dark industrial aesthetic with Space Mono + Syne fonts

### Job Importer
- Paste any job URL → AI (Claude) extracts: role, company, location, deadline, description, skills, requirements
- Supports LinkedIn, Handshake, Indeed, Glassdoor, Lever, Greenhouse, Workday, and most company career pages
- Manual entry fallback if extraction fails
- Editable fields before saving

### Application Tracker
- Full status pipeline: Saved → Applied → Phone Screen → Interview → Offer → Rejected → Withdrawn
- Dashboard with status summary cards
- Per-application detail view with notes tab
- Delete application with confirmation

### Master Resume
- Paste or upload your full resume once (stored locally, never leaves your browser)
- Foundation for all AI tailoring

### AI Resume Tailoring
- Generates 4–6 tailored resume bullets per job
- Mirrors keywords from the job description
- Uses STAR format implicitly
- Annotates each bullet with why it's relevant

### AI Cover Letter Generator
- Writes a personalized 3-paragraph cover letter (~250 words)
- Tailored to the specific company and role
- Sounds like a real student, not corporate speak
- Copy-to-clipboard button

---

## What's Next (Day 2)

### High Priority

#### 1. Export to PDF / DOCX
- "Download tailored resume" button on each job
- Merges your master resume with the tailored bullets
- Exports a clean, formatted PDF ready to upload
- Bonus: one-click DOCX for easy editing

#### 2. Deadline Reminders & Timeline
- Visual deadline calendar on the dashboard
- Color-coded urgency (red = <3 days, yellow = <7 days)
- Browser notification support (opt-in)

#### 3. Follow-up Email Drafts
- Per-stage email suggestions: post-application thank you, post-interview follow-up, offer negotiation
- AI drafts based on your notes and the job details

### Medium Priority

#### 4. Application Search & Filters
- Filter by status, company, deadline, date added
- Search by role or company name
- Sort options (newest, deadline, status)

#### 5. Job Match Score
- AI scores how well your resume matches the job (0–100%)
- Highlights skill gaps
- Suggests what to add/learn

#### 6. Bulk Import
- Paste multiple URLs at once
- Import from CSV (e.g. exported from Handshake)

### Future / Nice to Have

#### 7. Email Tracking Integration
- Connect Gmail to auto-detect replies
- Automatically update status when a recruiter responds
- Flag "no response" after 2 weeks

#### 8. Interview Prep
- AI generates likely interview questions based on the JD
- Lets you write and save your answers
- STAR story builder from your resume

#### 9. Analytics Dashboard
- Response rate, time-to-response, offer rate
- Which job boards give the best results
- Best days/times to apply

#### 10. Chrome Extension
- One-click "Add to CoopHunt" button on any job page
- No need to copy-paste URLs

---

## Running Locally

```bash
# Install dependencies
npm install

# Dev server (hot reload)
npm run dev

# Production build
npm run build
```

App runs at http://localhost:5173

All data is stored in your browser's localStorage under the key `coop_applications`.
Your master resume is stored under `coop_master_resume`.
Nothing is sent to any server except Claude API calls for AI features.
