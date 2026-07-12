# Any-Site Extension Unlock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unlock the CoopHunt browser extension to run on any website, not just Handshake.

**Architecture:** Two surgical edits — broaden `host_permissions` in the manifest so Chrome/Firefox grants scripting access to all URLs, and remove the `isHandshakeJob` gate in `popup.js` that short-circuits on non-Handshake tabs. The existing generic DOM scraper runs unchanged.

**Tech Stack:** Manifest V3 browser extension (Chrome/Firefox), vanilla JS

---

### Task 1: Broaden host permissions in manifest.json

**Files:**
- Modify: `extension/manifest.json`

- [ ] **Step 1: Open the manifest and replace host_permissions**

Replace:
```json
"host_permissions": ["https://app.joinhandshake.com/*", "https://uc.joinhandshake.com/*"],
```
With:
```json
"host_permissions": ["<all_urls>"],
```

Final `manifest.json` should look like:
```json
{
  "manifest_version": 3,
  "name": "CoopHunt",
  "version": "1.0",
  "description": "Add jobs to CoopHunt with one click",
  "permissions": ["activeTab", "scripting"],
  "host_permissions": ["<all_urls>"],
  "action": {
    "default_popup": "popup.html",
    "default_title": "Add to CoopHunt"
  },
  "browser_specific_settings": {
    "gecko": {
      "id": "coophunt@local",
      "strict_min_version": "109.0"
    }
  }
}
```

- [ ] **Step 2: Reload the extension**

In Chrome: go to `chrome://extensions` → find CoopHunt → click the refresh icon.
In Firefox: go to `about:debugging#/runtime/this-firefox` → find CoopHunt → click Reload.

- [ ] **Step 3: Verify permissions updated**

Open any non-Handshake site (e.g. `https://example.com`). Click the CoopHunt extension icon. It should no longer immediately show "Navigate to a Handshake job page…" — it will show "Checking page…" briefly (the existing init() still gates on isHandshakeJob, fixed in Task 2).

---

### Task 2: Remove the Handshake gate and rename the extractor

**Files:**
- Modify: `extension/popup.js`

- [ ] **Step 1: Rename `extractHandshakeJob` to `extractJob`**

There are two occurrences — the function declaration and the call site inside the `addBtn` click handler.

Change the function declaration (line ~4):
```js
// Before
function extractHandshakeJob() {
// After
function extractJob() {
```

Change the call site inside `addBtn.addEventListener('click', ...)` (line ~329):
```js
// Before
      func: extractHandshakeJob,
// After
      func: extractJob,
```

- [ ] **Step 2: Remove the isHandshakeJob check and early return**

Find this block in `init()` (lines ~298–303):
```js
  const isHandshakeJob = /^https:\/\/(?:app|uc)\.joinhandshake\.com\//.test(tab.url) && /\/\d{5,}/.test(tab.url);

  if (!isHandshakeJob) {
    statusEl.textContent = "Navigate to a Handshake job page to add it to CoopHunt.";
    return;
  }
```

Delete it entirely. The `init()` function should flow directly from the `chrome.tabs.query` call into the `quickPreview` try/catch.

- [ ] **Step 3: Update the status ready message**

Find (line ~318):
```js
  statusEl.textContent = "Ready to add this job.";
```
Leave as-is — it's already generic.

- [ ] **Step 4: Verify the final shape of `init()`**

After edits, `init()` should look like:
```js
async function init() {
  const statusEl = document.getElementById("status");
  const addBtn = document.getElementById("add-btn");
  const previewEl = document.getElementById("job-preview");
  const titleEl = document.getElementById("job-title");
  const companyEl = document.getElementById("job-company");

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: quickPreview,
    });
    if (result.title) {
      titleEl.textContent = result.title;
      companyEl.textContent = result.company || "";
      previewEl.style.display = "block";
    }
  } catch { /* preview is optional, ignore failures */ }

  statusEl.textContent = "Ready to add this job.";
  statusEl.classList.add("ready");
  addBtn.disabled = false;

  addBtn.addEventListener("click", async () => {
    addBtn.disabled = true;
    addBtn.innerHTML = '<span class="spinner"></span> Extracting…';
    statusEl.textContent = "Reading job details…";
    statusEl.className = "status";

    try {
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractJob,
      });

      const encoded = encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(result)))));
      await chrome.tabs.create({ url: `${COOPHUNT_URL}/?addJob=${encoded}` });
      window.close();
    } catch {
      statusEl.textContent = "Failed to extract job. Try refreshing the page.";
      statusEl.classList.add("error");
      addBtn.innerHTML = "Add to CoopHunt";
      addBtn.disabled = false;
    }
  });
}
```

- [ ] **Step 5: Reload the extension again**

Chrome: `chrome://extensions` → CoopHunt → refresh icon.
Firefox: `about:debugging#/runtime/this-firefox` → CoopHunt → Reload.

- [ ] **Step 6: Smoke test on a non-Handshake job page**

1. Navigate to any job posting (e.g. a Lever or Greenhouse URL, or a company careers page)
2. Click the CoopHunt extension icon
3. Expected: popup shows "Ready to add this job." with the job title/company preview (if detectable)
4. Click "Add to CoopHunt"
5. Expected: `localhost:5173` opens with the add-job form pre-filled

- [ ] **Step 7: Commit**

```bash
git add extension/manifest.json extension/popup.js
git commit -m "feat: unlock extension to work on any job site"
```
