# Implementation Plan: CalmClock Publish-Ready

## Overview

Eight orthogonal capabilities are added to the existing single-file vanilla JS PWA. All runtime JS additions go inside the existing IIFE in `index.html`. The only new runtime-facing JS file is `sw.js`. Build tooling lives under `scripts/` using Node.js core only, except for `@napi-rs/canvas` (dev dependency for icon generation). Tasks are ordered so quick wins and independent features come first, and the build pipeline — which depends on all assets existing — comes last.

Test setup: install `fast-check` as a dev dependency and place property tests in `tests/` as plain Node.js scripts runnable with `node tests/<file>.js` (no test runner required beyond Node core + fast-check).

---

## Tasks

- [x] 1. Fix the sound toggle icon in `index.html`
  - [x] 1.1 Replace the sound-OFF SVG in `updateSoundIcon()` with the speaker-slash design
    - Locate `updateSoundIcon()` inside the IIFE in `index.html`
    - Replace the muted-state `innerHTML` with the speaker + × lines SVG (two `<line>` elements: `x1="23" y1="9" x2="17" y2="15"` and `x1="17" y1="9" x2="23" y2="15"`, plus the speaker polygon)
    - Confirm the sound-ON branch retains the existing speaker-with-waves SVG unchanged
    - Verify both SVGs use `viewBox="0 0 24 24"`, `stroke-width="1.8"`, `stroke-linecap="round"`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [ ]* 1.2 Write property test for sound icon SVG consistency (Property 3)
    - **Property 3: Sound icon SVG attributes are visually consistent**
    - For `soundOn = true` and `soundOn = false`, assert the rendered SVG contains `viewBox="0 0 24 24"`, `stroke-width="1.8"`, and `stroke-linecap="round"`
    - File: `tests/sound-icon.test.js`; use `fc.boolean()` as generator
    - Tag: `// Feature: calm-clock-publish-ready, Property 3`
    - **Validates: Requirements 4.4**

- [x] 2. Add haptic feedback at session lifecycle transitions in `index.html`
  - [x] 2.1 Implement the `vibrate(pattern)` wrapper function inside the IIFE
    - Add `vibrate()` just before the existing audio engine section
    - Guard with `if (!('vibrate' in navigator)) return;`
    - Call `navigator.vibrate(0)` before every new pattern to cancel prior vibration
    - Wrap both calls in `try/catch` to swallow any thrown exceptions
    - _Requirements: 7.4, 7.5, 7.6_

  - [x] 2.2 Wire haptic call sites into the four lifecycle functions
    - `startTimer()`: add `vibrate(30)` after `setState(STATE.RUNNING)` — _Requirements: 7.1_
    - `resumeTimer()`: add `vibrate(30)` after `setState(STATE.RUNNING)` — _Requirements: 7.1_
    - `transitionToBreathing()`: add `vibrate([40, 60, 40])` after `setState(STATE.BREATHING)` — _Requirements: 7.2_
    - `transitionToComplete()`: add `vibrate(60)` after `setState(STATE.COMPLETE)` — _Requirements: 7.3_
    - Confirm no `if (soundOn)` guard wraps any of these calls — _Requirements: 7.5_

  - [ ]* 2.3 Write property test for cancel-before-trigger (Property 10)
    - **Property 10: Prior vibration is cancelled before every new haptic trigger**
    - Mock `navigator.vibrate` to record call order; generate a sequence of 2–10 rapid trigger events via `fc.array(fc.integer({min:1,max:3}), {minLength:2,maxLength:10})`
    - Assert `vibrate(0)` always precedes each non-zero pattern call
    - File: `tests/haptics.test.js`
    - Tag: `// Feature: calm-clock-publish-ready, Property 10`
    - **Validates: Requirements 7.6**

- [ ] 3. Implement the custom duration input in `index.html`
  - [x] 3.1 Add Custom button and hidden input to the Duration Dock HTML
    - Inside `.duration-dock` (the `role="radiogroup"` div), append after the 60 m `<button>`:
      - `<button class="dock-btn" id="customDurationBtn" aria-label="Enter custom duration" role="radio" aria-checked="false">Custom</button>`
      - `<input type="number" id="customDurationInput" class="dock-input-custom" min="1" max="180" aria-label="Custom duration in minutes" placeholder="min" hidden>`
    - _Requirements: 8.1_

  - [x] 3.2 Add `.dock-input-custom` CSS to the `<style>` block in `index.html`
    - Style as per design: transparent background, bottom border only, `width: 56px`, `min-height: 38px`, remove browser spinners via `-moz-appearance: textfield` and `::-webkit-inner/outer-spin-button { -webkit-appearance: none }`
    - _Requirements: 8.2_

  - [x] 3.3 Implement `validateCustomDuration(raw)` pure function inside the IIFE
    - Accept only strings matching `/^\d+$/` (rejects decimals, negatives, non-numeric)
    - Return the parsed integer if `1 ≤ n ≤ 180`, otherwise `null`
    - _Requirements: 8.3, 8.4_

  - [ ]* 3.4 Write property test for custom duration validator (Property 11)
    - **Property 11: Custom duration validator accepts exactly [1, 180] integers**
    - Generators: `fc.integer()` (all integers), `fc.float()` (decimals), `fc.string()` (arbitrary strings)
    - Assert `validateCustomDuration(String(n))` returns `n` for `1 ≤ n ≤ 180`; returns `null` for all others
    - File: `tests/validate-custom-duration.test.js`
    - Tag: `// Feature: calm-clock-publish-ready, Property 11`
    - **Validates: Requirements 8.3**

  - [x] 3.5 Implement custom duration JS controller inside the IIFE
    - Add DOM refs: `customDurationBtn`, `customDurationInput`, module-scoped `let isCustomActive = false`
    - `showCustomInput()`: hide button, show input, clear value, call `.focus()`
    - `hideCustomInput()`: show button, hide input
    - `confirmCustomDuration()`: validate; if null call `hideCustomInput()` and return (silent restore); if valid — deactivate all preset `dockBtns`, activate custom button, set `selectedMinutes`, `remainingMs`, `totalMs`, `savePreference('duration', valid)`, `renderUI()`, `setProgressRing(1)`
    - Event listeners: `customDurationBtn` click → `showCustomInput()` (guard: return if RUNNING or BREATHING); `customDurationInput` keydown Enter → `confirmCustomDuration()`; keydown Escape → `hideCustomInput()`; `blur` → `confirmCustomDuration()` only if input not already hidden
    - In existing `dockBtns` click handlers, add: `isCustomActive = false; customDurationBtn.classList.remove('active'); customDurationBtn.setAttribute('aria-checked','false')`
    - _Requirements: 8.2, 8.3, 8.4, 8.5, 8.6, 8.8_

  - [ ] 3.6 Add disabled-state handling and localStorage restore for custom duration
    - In `renderUI()`, alongside the existing dock button disable logic, add: `customDurationBtn.disabled = dockDisabled`
    - In `loadPreferences()`, after the existing `DURATION_MAP.includes(savedDuration)` branch, add the else-if block that restores a custom duration (sets `selectedMinutes`, `remainingMs`, `totalMs`, `isCustomActive = true`, activates button, calls `renderUI()` and `setProgressRing(1)`)
    - _Requirements: 8.7, 8.9_

  - [ ]* 3.7 Write property test for custom duration timer display (Property 12)
    - **Property 12: Any valid custom duration sets the timer display correctly**
    - Generator: `fc.integer({min:1, max:180})`
    - Simulate `confirmCustomDuration()` with a mocked DOM; assert `selectedMinutes === d` and hero time display reads `MM:SS` with seconds `00`
    - File: `tests/custom-duration-display.test.js`
    - Tag: `// Feature: calm-clock-publish-ready, Property 12`
    - **Validates: Requirements 8.5**

- [ ] 4. Checkpoint — core in-IIFE features
  - Ensure all tests in `tests/` pass with `node tests/<file>.js` for tasks 1–3, ask the user if questions arise.

- [x] 5. Create the Service Worker (`sw.js`)
  - [x] 5.1 Write `sw.js` with install, activate, and fetch handlers
    - Top-level constants: `CACHE_VERSION = 'v1'`, `CACHE_NAME = 'calmclock-v1'`, `PRECACHE_ASSETS = ['./', './index.html', './manifest.json', './sw.js']`
    - `install` handler: `cache.addAll(PRECACHE_ASSETS)`, call `self.skipWaiting()`
    - `activate` handler: delete all caches where `key !== CACHE_NAME`, call `clients.claim()`
    - `fetch` handler: only intercept same-origin GET requests; delegate to `cacheFirst(request)`
    - `cacheFirst(request)`: try cache match → return if hit; else fetch network → if `response.ok` put clone in cache → return response; catch → return `new Response('Offline — resource not in cache', { status: 503, headers: { 'Content-Type': 'text/plain' } })`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8_

  - [x] 5.2 Register the Service Worker from `index.html`
    - Add the registration snippet **after** the closing `</script>` tag of the IIFE, before `</body>`:
      ```html
      <script>
        if ('serviceWorker' in navigator) {
          window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js').catch(() => {});
          });
        }
      </script>
      ```
    - _Requirements: 1.1, 1.7_

  - [ ]* 5.3 Write property test for stale cache cleanup (Property 1)
    - **Property 1: Stale caches are always cleaned on SW activate**
    - Generator: `fc.array(fc.string(), {minLength:1,maxLength:10})` for pre-existing cache key names
    - Simulate the activate handler logic against a mock `caches` object; assert only `'calmclock-v1'` survives
    - File: `tests/sw-cache-cleanup.test.js`
    - Tag: `// Feature: calm-clock-publish-ready, Property 1`
    - **Validates: Requirements 1.6**

- [ ] 6. Generate PNG icons and Apple Touch Icon
  - [x] 6.1 Install `@napi-rs/canvas` as a dev dependency
    - Run `npm install --save-dev @napi-rs/canvas@0.1.53`
    - Confirm `package.json` devDependencies contains `"@napi-rs/canvas": "^0.1.53"`
    - _Requirements: 2.1, 2.2, 3.1_

  - [ ] 6.2 Create `scripts/generate-icons.js`
    - `drawIcon(size)`: create canvas, fill `#fdfdfb` background, draw outer ring (`strokeStyle: '#7aab8a'`, `lineWidth: size * 0.06`, radius `size * 0.42`), draw inner dot (`fillStyle: 'rgba(122, 171, 138, 0.7)'`, radius `size * 0.14`), return `canvas.toBuffer('image/png')`
    - Write to: `icons/icon-192.png` (192×192), `icons/icon-512.png` (512×512), `apple-touch-icon.png` (180×180)
    - Create `icons/` directory with `fs.mkdirSync(..., { recursive: true })` before writing
    - Log each generated file to stdout
    - _Requirements: 2.1, 2.2, 2.4, 3.1_

  - [ ] 6.3 Add `generate-icons` npm script to `package.json`
    - Add `"generate-icons": "node scripts/generate-icons.js"` to `scripts`
    - _Requirements: 2.1, 2.2, 3.1_

- [ ] 7. Update `manifest.json` and `index.html` head links
  - [ ] 7.1 Replace icon entries in `manifest.json` with PNG file references
    - Remove the existing `data:` URI icon entry
    - Add `{ "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" }`
    - Add `{ "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }`
    - _Requirements: 2.3, 2.4, 2.5_

  - [ ] 7.2 Add Apple Touch Icon link to `index.html` `<head>`
    - Insert `<link rel="apple-touch-icon" href="apple-touch-icon.png">` as the **first** `<link>` tag in `<head>`, before the manifest link
    - _Requirements: 3.2_

  - [ ]* 7.3 Write property test for manifest icon sources (Property 2)
    - **Property 2: manifest.json icon sources are never data URIs**
    - Generator: `fc.array(fc.record({ src: fc.oneof(fc.constant('icons/icon-192.png'), fc.constant('icons/icon-512.png'), fc.string()), sizes: fc.string(), type: fc.string(), purpose: fc.string() }), {minLength:1, maxLength:5})`
    - Assert no `src` field in the icons array starts with `"data:"`
    - File: `tests/manifest-icons.test.js`
    - Tag: `// Feature: calm-clock-publish-ready, Property 2`
    - **Validates: Requirements 2.5**

- [ ] 8. Implement session history and stats panel in `index.html`
  - [x] 8.1 Add the History Module functions inside the IIFE
    - Constants: `HISTORY_KEY = 'cc_history'`, `HISTORY_MAX = 90`
    - `loadHistory()`: try `localStorage.getItem` → `JSON.parse` → return if array; catch or null → return `[]`
    - `saveHistory(records)`: try `localStorage.setItem`; catch → swallow
    - `recordSession(durationMinutes, breathingCompleted)`: load, push `{ durationMinutes, completedAt: new Date().toISOString(), breathingCompleted }`, trim to 90 with `while (records.length > HISTORY_MAX) records.shift()`, save
    - `computeStats(records)`: return `{ totalSessions: records.length, totalMinutes: sum of durationMinutes, todaySessions: count whose localeDateString matches today }`
    - `formatFocusTime(totalMinutes)`: `h = Math.floor(m/60)`, `min = m % 60`; return `"${min} min"` / `"${h} h"` / `"${h} h ${min} min"` (truncation, not rounding)
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.9, 5.11, 5.12_

  - [ ]* 8.2 Write property test for session record shape (Property 4)
    - **Property 4: Session record fields are always well-formed on append**
    - Generator: `fc.integer({min:1, max:180})`, `fc.boolean()` for each call to `recordSession()`
    - Mock `localStorage`; assert appended record has matching `durationMinutes`, valid ISO-8601 `completedAt`, matching `breathingCompleted`
    - File: `tests/session-record.test.js`
    - Tag: `// Feature: calm-clock-publish-ready, Property 4`
    - **Validates: Requirements 5.1**

  - [ ]* 8.3 Write property test for history 90-record cap (Property 5)
    - **Property 5: Session history never exceeds 90 records**
    - Generator: `fc.array(fc.integer({min:1, max:180}), {minLength:1, maxLength:200})`
    - Mock `localStorage`; call `recordSession()` for each element; assert `loadHistory().length <= 90`
    - File: `tests/history-cap.test.js`
    - Tag: `// Feature: calm-clock-publish-ready, Property 5`
    - **Validates: Requirements 5.2**

  - [ ]* 8.4 Write property test for total session count identity (Property 6)
    - **Property 6: Total session count equals history array length**
    - Generator: `fc.array(fc.record({ durationMinutes: fc.integer({min:1,max:180}), completedAt: fc.constant(new Date().toISOString()), breathingCompleted: fc.boolean() }))`
    - Assert `computeStats(arr).totalSessions === arr.length`
    - File: `tests/stats-total-count.test.js`
    - Tag: `// Feature: calm-clock-publish-ready, Property 6`
    - **Validates: Requirements 5.3**

  - [ ]* 8.5 Write property test for focus time formatter (Property 7)
    - **Property 7: Focus time formatter is correct for all inputs**
    - Generator: `fc.integer({min:0, max:9999})`
    - Assert the hours component equals `Math.floor(m/60)` and minutes component equals `m % 60`
    - File: `tests/format-focus-time.test.js`
    - Tag: `// Feature: calm-clock-publish-ready, Property 7`
    - **Validates: Requirements 5.4**

  - [ ]* 8.6 Write property test for today's session filter (Property 8)
    - **Property 8: Today's session count matches timestamp filter**
    - Generator: `fc.array(fc.record({ durationMinutes: fc.integer({min:1,max:180}), completedAt: fc.date().map(d => d.toISOString()), breathingCompleted: fc.boolean() }))`
    - Manually count records whose local date matches today's; assert equals `computeStats(arr).todaySessions`
    - File: `tests/stats-today-count.test.js`
    - Tag: `// Feature: calm-clock-publish-ready, Property 8`
    - **Validates: Requirements 5.5**

  - [x] 8.7 Add Stats Panel HTML to `index.html` body
    - Insert the `<div id="statsOverlay" ...>` overlay (with `statsPanel`, `statsHeader`, `statsEmptyState`, `statsContent` grid, and `statsFooter`) after `.app-shell` closing tag
    - Add the stats icon `<button id="statsToggle" ...>` (bar-chart SVG) to `.top-actions` between the sound toggle and the focus-mode toggle
    - _Requirements: 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10_

  - [x] 8.8 Add Stats Panel CSS to the `<style>` block in `index.html`
    - Add all `.stats-overlay`, `.stats-panel`, `.stats-header`, `.stats-title`, `.stats-grid`, `.stat-card`, `.stat-value`, `.stat-label`, `.stats-empty`, `.stats-empty-sub`, `.stats-footer` rules from the design doc
    - _Requirements: 5.6, 5.7_

  - [ ] 8.9 Implement Stats Panel JS controller inside the IIFE
    - DOM refs: `statsToggle`, `statsOverlay`, `statsCloseBtn`, `clearHistoryBtn`, `statTotalSessions`, `statTotalTime`, `statTodaySessions`, `statsEmptyState`, `statsContent`
    - `openStats()`: compute stats, toggle empty/content visibility, set text values, remove `hidden`, rAF → add `visible` class, set `statsVisible = true`, focus close button, announce
    - `closeStats()`: remove `visible` class, set `statsVisible = false`, on `transitionend` set `hidden`, announce
    - Event listeners: `statsToggle` click (toggle open/close), `statsCloseBtn` click, backdrop click (`e.target === statsOverlay`), `clearHistoryBtn` click with `confirm()` guard → `saveHistory([])` → `openStats()`
    - In the existing `keydown` switch, add `case 'Escape'`: if `statsVisible` call `closeStats()` and `break` before existing escape logic
    - _Requirements: 5.6, 5.7, 5.8, 5.9, 5.10, 5.11_

  - [ ] 8.10 Wire `recordSession()` into the session completion flow
    - Add module-scoped `let breathingWasSkipped = false`
    - In `skipBtn` click handler, set `breathingWasSkipped = true` before calling `transitionToComplete()`
    - In `transitionToComplete()`, after `setState(STATE.COMPLETE)`, add: `recordSession(selectedMinutes, !breathingWasSkipped); breathingWasSkipped = false;`
    - _Requirements: 5.1_

- [ ] 9. Checkpoint — stats and IIFE features
  - Ensure all tests pass and the app loads in a browser without console errors, ask the user if questions arise.

- [ ] 10. Create the build pipeline
  - [ ] 10.1 Create `scripts/build.js`
    - Constants: `ROOT`, `DIST = path.join(ROOT, 'dist')`; flat asset list: `['index.html', 'manifest.json', 'sw.js', 'apple-touch-icon.png']`
    - Clean `dist/` with `fs.rmSync(DIST, { recursive: true, force: true })` if it exists, then `fs.mkdirSync(DIST, { recursive: true })`
    - For each flat asset: check existence with `fs.existsSync`; if missing → `process.stderr.write(...)` + `process.exit(1)`; copy with `fs.copyFileSync` wrapped in try/catch → on error `process.stderr.write(...)` + `process.exit(1)`
    - Copy `icons/` directory recursively via a `copyDir(srcDir, destDir)` helper; if `icons/` missing → stderr + exit 1
    - On success: `console.log('Build complete → dist/')` + `process.exit(0)`
    - _Requirements: 6.1, 6.2, 6.3, 6.8, 6.9_

  - [ ] 10.2 Update `package.json` with build and generate-icons scripts
    - Add/update `scripts`:
      - `"generate-icons": "node scripts/generate-icons.js"`
      - `"build": "npm run generate-icons && node scripts/build.js"`
    - Confirm `devDependencies` contains `"@napi-rs/canvas": "^0.1.53"`
    - _Requirements: 6.1, 6.4_

  - [ ] 10.3 Create or update `.gitignore`
    - Ensure `dist/` and `node_modules/` are listed (create file if absent)
    - _Requirements: 6.5_

  - [ ] 10.4 Create `netlify.toml`
    - Content: `[build]\n  command = "npm run build"\n  publish = "dist"`
    - _Requirements: 6.6_

  - [ ] 10.5 Create `.github/workflows/deploy.yml`
    - Trigger: push to `main`; permissions: `contents: read`, `pages: write`, `id-token: write`; concurrency group `pages` with `cancel-in-progress: true`
    - Steps: `actions/checkout@v4`, `actions/setup-node@v4` (node 20, cache npm), `npm ci`, `npm run build`, `actions/configure-pages@v4`, `actions/upload-pages-artifact@v3` (path `dist`), `actions/deploy-pages@v4`
    - _Requirements: 6.7_

- [ ] 11. Final checkpoint — full build verification
  - Run `npm install` and `npm run build`; confirm `dist/` contains `index.html`, `manifest.json`, `sw.js`, `apple-touch-icon.png`, `icons/icon-192.png`, `icons/icon-512.png`
  - Run all property tests in `tests/` with `node tests/<file>.js`
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Property tests use `fast-check` (`npm install --save-dev fast-check`); each test file is a self-contained Node.js script
- All runtime JS changes are inside the existing IIFE in `index.html` — no new script tags except the SW registration snippet
- The build pipeline (task 10) must run after icons exist on disk; `npm run build` calls `generate-icons` first as a pre-step
- Checkpoints at tasks 4, 9, and 11 validate incremental progress before moving to the next phase

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "3.1", "3.2", "3.3", "5.1", "8.1", "8.7", "8.8"] },
    { "id": 1, "tasks": ["1.2", "2.2", "3.4", "3.5", "5.2", "6.1", "8.2", "8.3", "8.4", "8.5", "8.6"] },
    { "id": 2, "tasks": ["2.3", "3.6", "3.7", "5.3", "6.2", "8.9", "8.10"] },
    { "id": 3, "tasks": ["6.3", "7.1", "7.2"] },
    { "id": 4, "tasks": ["7.3", "10.1", "10.2", "10.3", "10.4", "10.5"] }
  ]
}
```
