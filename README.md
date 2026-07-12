# CoopTracker

A co-op/internship application tracker: a React SPA for managing applications, tailoring resumes and cover letters per job, plus an optional job-board scout server and a browser extension for one-click capture from any job posting page.

## Stack

- **Frontend**: React + Vite, all state in `localStorage` (no backend required for core tracking)
- **AI features** (resume tailoring, cover letter generation, job description parsing): calls a **locally-hosted [Ollama](https://ollama.com)** server — no API key, no data leaves your machine
- **Scout server** (optional): Node/Express + SQLite (`server/`), polls Greenhouse/Lever job boards for configured companies
- **Browser extension** (optional): Manifest V3, scrapes job postings from the current page and hands them to the app

## Setup

### 1. Frontend

```bash
npm install
npm run dev      # http://localhost:5173
```

### 2. AI features (Ollama)

Install [Ollama](https://ollama.com) and pull a model:

```bash
ollama pull llama3.1        # or any model you prefer
ollama serve                # runs on http://localhost:11434 by default
```

In the app's Settings, set the model name(s) to use (`coop_ollama_model` for generation, `coop_digest_model` for job description parsing). No cloud API key is needed or supported — everything runs against your local Ollama instance.

### 3. Scout server (optional)

Only needed if you want automatic job-board polling instead of manually pasting job descriptions.

```bash
cd server
npm install
npm start         # http://127.0.0.1:3001, binds to localhost only
```

Add companies to track via the Scout tab in the app (name, ATS slug, and whether they use Greenhouse or Lever).

### 4. Browser extension (optional)

```
chrome://extensions → Enable Developer Mode → Load unpacked → select the extension/ directory
```

The extension runs on any page (broad `<all_urls>` permission, since job postings live on arbitrary company career-page domains) and only reads visible page text/DOM to extract job details — it never executes page content or navigates anywhere on its own. Click its icon on a job posting to scrape and hand the listing to the app.

## Notes on data

- All application/resume data lives in your browser's `localStorage` — nothing is uploaded anywhere.
- The scout server's SQLite DB and any exported resume/cover-letter PDFs are gitignored and stay local; they are not part of this repo.
- AI calls go to your local Ollama instance only.
