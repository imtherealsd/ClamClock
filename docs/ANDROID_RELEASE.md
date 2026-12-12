# Android release checklist

## Prepared in this repository

- Capacitor Android project, target/compile API 36, minimum API 24.
- Android hardware Back gesture/button integration (`OnBackPressedCallback` dismissing open panels, Focus Mode, or custom duration input before minimizing).
- Edge-to-edge dynamic light/dark status & navigation bar contrast (`SystemBars` + `CalmNativeBridge.setSystemBarTheme`), safe-area insets, and native `FLAG_KEEP_SCREEN_ON` fallback during active sessions.
- Release R8 code & resource shrinking (`minifyEnabled true`, `shrinkResources true` with `res/raw/keep.xml` and ProGuard keep rules for `CalmNativeBridge`).
- Offline fonts, generated clock launcher icons, bundled vector notification icon (`ic_stat_calmclock`), and local privacy page.
- Independent Session Bells toggle, optional Android completion notification (`@capacitor/local-notifications`, with `SCHEDULE_EXACT_ALARM` stripped via `tools:node="remove"`), timer persistence, working statistics, and custom-duration/keyboard fixes.
- Browser regression tests and Gradle debug/release/lint build commands.
- No ads or purchases in this first testing build.

## Before the first Play upload

1. Confirm the permanent application ID `app.sdlabs.calmclock` with SD LABS. If another app already uses it in your Play account, use the intended existing ID instead. Change the Capacitor config, Gradle namespace/applicationId, Java package/path, and strings consistently before building.
2. Support email is `sdlabofficial02@gmail.com`. Finalize `privacy.html`, deploy it with the included GitHub Pages workflow, and add the resulting public URL to Play Console.
3. Create an upload key using the [key-generation guide](CREATE_UPLOAD_KEY.md). Store the key and passwords securely with an independent backup; never commit them. Use a long validity period (e.g. 10,000 days).
4. Build a signed release AAB using that upload key. Enroll in Play App Signing when prompted by Play Console. `bundleRelease` alone produces an unsigned bundle unless a signing config has been provided.
5. Review the merged release manifest, Data safety and all app-content declarations against the actual submitted binary. This version has local-only app data, optional local completion notifications (`POST_NOTIFICATIONS` requested only if enabled in Preferences; `SCHEDULE_EXACT_ALARM` stripped), no analytics/ads SDKs, and no login. Reassess disclosures if SDKs, purchases or network features are added.
6. Fill the store listing, category, target audience and content-rating questionnaire honestly. Avoid claims that the app treats anxiety or medical conditions.
7. Upload the signed AAB to internal testing and install via Play before closed testing. Increment versionCode for every subsequent upload.
8. For applicable new personal accounts, recruit at least 12 testers who remain opted in continuously for 14 days, collect meaningful feedback, and apply for production access. Google reviews that application; the elapsed testing period is not automatic approval.

## Real-device acceptance tests

Run on at least one physical phone; emulator/browser checks are not sufficient:

- Start a 1-minute session, lock for 20 seconds, unlock: the correct time remains.
- Lock past the deadline (both with Completion Notification off and optionally toggled on): verify return starts breathing at cycle 1, and verify Android's Back button closes open panels/Focus Mode before exiting.
- Switch apps, swipe CalmClock away, reopen: running and paused states restore correctly.
- Pause, leave for 2 minutes, reopen: paused time has not changed.
- Finish and skip breathing; each produces exactly one history entry after restart.
- Rotate, open the keyboard, use large system text, TalkBack, dark theme, and gesture/three-button navigation. Controls remain reachable and readable.
- Fresh install with airplane mode: app, fonts, icons and privacy page work.
- Clear history and clear app storage; verify the expected data is removed.
- Check sound toggle, vibration, audio interruption and battery saver on physical hardware.
- Test the signed Play-installed build, not only the debug APK.

## Official references (checked September 16, 2026)

- [Target API requirements](https://developer.android.com/google/play/requirements/target-sdk)
- [Personal-account testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)
- [Android app signing](https://developer.android.com/studio/publish/app-signing)
- [Google Play user data policy](https://support.google.com/googleplay/android-developer/answer/10144311)

No Play Console upload or public publishing has been performed by this preparation work.
