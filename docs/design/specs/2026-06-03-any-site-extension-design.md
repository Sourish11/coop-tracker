# Design: Enable Extension on Any Job Site

**Date:** 2026-06-03  
**Scope:** `extension/` directory only — no changes to the React app

## Problem

The CoopHunt browser extension only activates on `app.joinhandshake.com` and `uc.joinhandshake.com`. The scraper logic is already generic (broad CSS selectors, heuristics, title/body text fallbacks), but two hard gates prevent it from running anywhere else:

1. `manifest.json` — `host_permissions` lists only Handshake URLs
2. `popup.js` — `init()` checks `isHandshakeJob` and returns early with an error message on any other site

## Solution: Pure unlock

Remove both gates. No new logic added.

### Changes

**`extension/manifest.json`**
- Replace `host_permissions: ["https://app.joinhandshake.com/*", "https://uc.joinhandshake.com/*"]` with `"<all_urls>"`

**`extension/popup.js`**
- Delete the `isHandshakeJob` variable and the early-return block that shows "Navigate to a Handshake job page"
- Rename `extractHandshakeJob` → `extractJob` (the function is already generic)
- Update the matching call site in `addBtn` click handler

**`extension/popup.html`**
- No changes needed (no Handshake-specific text)

## Data flow (unchanged)

1. User opens any job page → clicks the extension popup → clicks "Add to CoopHunt"
2. `extractJob` runs via `chrome.scripting.executeScript` on the active tab
3. Result is base64-encoded and opened as `localhost:5173/?addJob=<encoded>`
4. The React app's existing `AddJob` form renders with pre-filled fields for user review before saving

## Graceful degradation

When the scraper finds little (JS-heavy pages, unusual layouts), the form opens with empty or partial fields. The user fills in what's missing. This is the same flow as today when Handshake fields are missing — the app already handles it.

## Out of scope

- Site-specific extractors (LinkedIn, Indeed, Lever, etc.)
- Confidence indicators or manual fallback forms in the popup
- Changes to the React app
