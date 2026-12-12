# CalmClock — SD LABS

Offline focus timer with a one-minute guided breathing break. The existing web UI is packaged with Capacitor 8 for Android (minimum Android 7 / API 24, target API 36).

## Develop and verify

Requires Node 22+, JDK 21, Android SDK platform 36 and Android build tools. Install dependencies with `npm ci`.

```powershell
npm run dev
npm test
npm run android:sync
cd android
.\gradlew.bat assembleDebug bundleRelease lintDebug
```

`npm run dev` builds first and serves `dist` on port 3000. Rebuild after changes; no live bundler is used. Playwright requires Chromium (`npx playwright install chromium` if unavailable). Set your Android SDK location in the ignored `android/local.properties`, e.g. `sdk.dir=C:/Users/YOU/AppData/Local/Android/Sdk`, or set `ANDROID_HOME`.

- Test APK: `android/app/build/outputs/apk/debug/app-debug.apk` (debug signed, for local installation).
- Release bundle: `android/app/build/outputs/bundle/release/app-release.aab` (R8 minified & resource-shrunk; unsigned unless upload signing is configured).
- Lint report: `android/app/build/reports/lint-results-debug.html`.

Do not upload the unsigned bundle to Play. See [release checklist](docs/ANDROID_RELEASE.md) for signing and remaining submission steps.

## Behavior and privacy

- Focus uses an absolute deadline and persists across reloads / process restarts. Paused sessions retain remaining time.
- When a focus session expires while away, breathing begins on return. On Android, an optional opt-in toggle lets you schedule a local completion notification (`POST_NOTIFICATIONS`, using standard inexact `allowWhileIdle` with `SCHEDULE_EXACT_ALARM` stripped from the manifest). Otherwise, no background notification/alarm is scheduled, and ambient sound is not guaranteed while locked or closed.
- Breathing already started resumes from elapsed time; completing or skipping records one session. An elapsed breathing sequence may finish while away; history is not proof that the exercise was followed.
- Preferences, optional intention, active session and the last 90 completed sessions stay in local WebView storage. Android backup and device transfer are disabled. No ads, analytics, accounts, or billing SDKs are included.
- Fonts are bundled from Fontsource with their licenses. Android uses packaged assets and does not register a service worker. Web builds precache all essential assets with a content-versioned cache.

## Release identity

Developer: **SD LABS**. Proposed application ID: **app.sdlabs.calmclock**. Confirm this identifier before first Play upload; it is the app's permanent store identity. Version name 1.0.0 / code 1 is configured in `android/app/build.gradle` (the earlier web package retains its 2.0.0 version).

Public support email: **sdlabofficial02@gmail.com**. Host the bundled policy with the included GitHub Pages workflow; the final URL depends on your GitHub username and repository name.
