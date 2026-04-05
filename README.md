# OpenAI Usage Inspector

Authenticated browser extension for reading Codex usage and limit data from ChatGPT with the browser's existing login session.

## Why this structure

- It does not try to read cookies directly.
- It runs inside the logged-in page context, so the site's own authenticated fetch/XHR calls are visible.
- It treats DOM scraping as a fallback, not the primary source.
- It keeps extraction rules in one file so site changes are isolated.
- It targets the known Codex usage page directly: `https://chatgpt.com/codex/settings/usage`

## How it works

1. The popup asks the background worker to refresh a target.
2. The background worker opens or reuses the authenticated Codex usage tab.
3. A content script injects `page-hook.js` into the page's main world.
4. The hook watches `fetch` and `XMLHttpRequest` responses for relevant JSON payloads.
5. Matching fields such as `limit`, `usage`, `remaining`, `weekly`, or `reset` are extracted and stored.
6. If no network payload is found, a small DOM fallback runs.

## Files

- `manifest.json`: MV3 manifest with host permissions for `chatgpt.com` and `platform.openai.com`
- `background.js`: target tab lifecycle and snapshot storage
- `content.js`: bridge between page context and extension context
- `page-hook.js`: intercepts authenticated page requests
- `extractor.js`: configurable targets and extraction rules
- `popup.html` and `popup.js`: simple inspector UI

## Installation

1. Open Chrome or Safari-equivalent extension developer mode.
2. Load this directory as an unpacked extension:
   `/home/florist/dev/openai-usage-extension`
3. Sign in to ChatGPT or OpenAI in the browser first.
4. Make sure `https://chatgpt.com/codex/settings/usage` loads in that browser session.
5. Open the extension popup and press `Refresh`.

## Next hardening steps

- Replace the remaining broad fallback URL patterns in `extractor.js` once the exact network endpoint is identified.
- Add target-specific field normalizers so raw matches become a stable summary.
- Add per-target schema validators and versioned parsers.
- Log unknown payload shapes for future extractor updates.

## Important limits

- This depends on private web app behavior, so OpenAI can still change it at any time.
- If the site uses a non-network local store for rendering usage, a target-specific adapter will be needed.
- Review the site's terms before distributing a packaged version.
