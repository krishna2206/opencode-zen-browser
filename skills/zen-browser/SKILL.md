---
name: zen-browser
description: Use the zen-browser CLI to inspect and interact with attached tabs in Zen Browser (DOM snapshots, Markdown extraction, clicks, typing, scrolling, passive XHR capture, same-site authenticated fetch, and screenshots). Activate when the user asks to browse, test a web app, read a logged-in page, or inspect network requests in Zen Browser.
---

# Zen Browser CLI (`zen-browser`)

Controls only the Zen Browser tabs explicitly attached by the user (or opened via `zen-browser open`). Unattached tabs remain invisible. Respects the extension's Read-only popup switch (blocks `click`, `type`, `back`, and non-`GET`/`HEAD` `fetch`).

The user keeps browsing while you work, so stay in the background: every command, `screenshot` included, works on background tabs without taking their focus. Use `open --active` only when the user explicitly asks to be shown a page (it is ignored unless they enabled foreground tabs in the extension popup).

## Workflow

1. Inspect currently attached tabs:
   ```sh
   zen-browser tabs
   ```
2. Open a background tab if needed, or reuse an attached `--tab <id>`:
   ```sh
   zen-browser open "https://example.com"
   ```
3. Read the page first with `snapshot`:
   - Use `--mode interactive` (default) to get `@1`, `@2` element refs (`--scope auto|main|body`).
   - Use `--mode markdown` for prose/articles.
   ```sh
   zen-browser snapshot --tab 12
   zen-browser snapshot --tab 12 --mode markdown --max-chars 12000
   ```
4. Act on `@ref`s from the latest `snapshot` (always re-snapshot after navigation or closing a modal):
   ```sh
   zen-browser type @3 "hello@example.com" --tab 12
   zen-browser click @4 --tab 12 --wait-ms 500
   zen-browser wait --text "Dashboard" --tab 12 --ms 5000
   zen-browser scroll down --amount 800 --tab 12
   zen-browser back --tab 12
   ```
5. Inspect recent XHR/fetch traffic or call same-site APIs using the browser's live cookies/TLS:
   ```sh
   zen-browser network --tab 12 --filter graphql --limit 10
   zen-browser fetch "/api/me" --tab 12
   zen-browser fetch "https://api.example.com/public" --credentials omit --tab 12
   ```
6. Take a screenshot only when visual layout matters (prints saved temp file path):
   ```sh
   zen-browser screenshot --tab 12
   ```
7. Clean up tabs opened by the agent (or detach user-owned tabs without closing them):
   ```sh
   zen-browser close 12
   ```

## Tips

- Pass `--json` to any command when structured output is needed.
- Combine sequential steps in one shell command with `&&` to save turns.
- `zen-browser scroll down` automatically scrolls an open modal/dialog if it has a scrollable container; for a specific side panel or list (e.g. comments pane), pass `--ref <@ref>` targeting any element inside that panel to scroll its nearest scrollable ancestor.
- For long pages or comment threads, raise `--max-chars 20000` on `snapshot` (DOM text inside the open dialog is returned without needing to scroll if already loaded) and click "View more" / filter controls before scrolling.
- Without `--tab`, commands target the only attached tab, else the only tab you opened, else the active tab. Pass `--tab <id>` whenever several tabs are attached.
- Pages you act on show a halo and ignore the user's clicks. When you hit a login, captcha or 2FA step, ask the user to press "Reprendre la main" on the page, then "Rendre à OpenCode" when done.
- `USER_HAS_CONTROL` means the user took the page over: you can still read it (`snapshot`, `screenshot`), but stop acting on it and wait for them.
- A click that opens a new tab opens it in the background, already attached: use the returned `openedTabId`, or run `zen-browser tabs`.
- If `zen-browser` reports the bridge is unavailable, ensure Zen Browser is running, the extension is installed, and `node host/install.mjs` was run on this machine.
