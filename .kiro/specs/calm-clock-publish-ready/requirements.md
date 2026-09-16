# Requirements Document

## Introduction

CalmClock is a single-file vanilla JS Progressive Web App (PWA) focus timer with guided breathing exercises. The app is functionally complete but is missing several capabilities required for production deployment to web hosts, app stores, and mobile homescreens. This feature covers the work needed to make CalmClock fully publish-ready: offline support via a Service Worker, proper PNG icons, a session history tracker, a corrected sound icon, a static build and deployment pipeline, iOS homescreen support, haptic feedback, and a custom duration input.

## Glossary

- **App**: The CalmClock PWA (index.html + supporting assets).
- **Service_Worker**: The browser-managed background script (`sw.js`) that intercepts network requests and manages the offline cache.
- **Cache**: The browser Cache Storage managed by the Service_Worker.
- **PWA**: Progressive Web App — a web application installable on device homescreens with offline capability.
- **Icon**: A PNG image used by the OS to represent the App on homescreens, app drawers, and splash screens.
- **Apple_Touch_Icon**: The PNG image (`apple-touch-icon.png`) iOS uses when the user adds the App to the homescreen.
- **Session**: A completed focus timer run (timer reached zero and the breathing exercise finished or was skipped).
- **Session_History**: The persistent log of completed Sessions stored in `localStorage`.
- **Stats_Panel**: The UI overlay that displays Session_History data to the user.
- **Sound_Icon**: The speaker icon displayed on the sound toggle button in the top action bar.
- **Haptics**: Device vibration triggered via the Vibration API.
- **Build_Pipeline**: The npm scripts and configuration that produce a deployable static output.
- **Custom_Duration**: A user-entered focus duration in minutes that is not one of the six preset values.
- **Duration_Dock**: The horizontal scrollable row of preset duration buttons.
- **Validator**: The input validation logic that checks Custom_Duration values.

---

## Requirements

### Requirement 1: Service Worker and Offline Support

**User Story:** As a user on a mobile device, I want the app to work without an internet connection, so that I can run a focus session even when I lose connectivity or load the app from my homescreen.

#### Acceptance Criteria

1. THE App SHALL include a `sw.js` Service Worker file registered from `index.html` on page load.
2. WHEN the Service_Worker is installed, THE Service_Worker SHALL pre-cache `index.html`, `manifest.json`, and `sw.js` as the minimum required asset set.
3. WHEN a network request is made for a cached asset, THE Service_Worker SHALL respond with the cached version within 200 ms without making a network request.
4. IF a network request is made for an asset not present in the Cache, THEN THE Service_Worker SHALL attempt the network request, return the network response, and add the successfully fetched asset to the Cache.
5. IF a network request is made for an asset not present in the Cache and the network fetch fails, THEN THE Service_Worker SHALL return a failure response without throwing an uncaught exception.
6. WHEN the Service_Worker is updated (a new `sw.js` is deployed with a different `CACHE_VERSION` value), THE Service_Worker SHALL delete all caches whose keys do not match the new `CACHE_VERSION` during the activate event, and SHALL call `clients.claim()` so that open tabs use the new Service_Worker without requiring a manual browser refresh.
7. WHEN the Service_Worker registration fails, THE App SHALL continue to function normally as a non-offline web application without throwing an uncaught exception.
8. THE App SHALL include a `CACHE_VERSION` constant in `sw.js` so that changing `CACHE_VERSION` triggers a new install event and causes stale caches to be deleted during activation.

---

### Requirement 2: PNG Icons for Homescreen and App Stores

**User Story:** As a user installing the app on my homescreen, I want to see a proper app icon, so that CalmClock looks like a native app and is recognisable on my device.

#### Acceptance Criteria

1. THE App SHALL include a `icons/icon-192.png` file that is exactly 192×192 pixels and uses the PNG format with a bit depth of 8 or 32 bits per channel.
2. THE App SHALL include a `icons/icon-512.png` file that is exactly 512×512 pixels and uses the PNG format with a bit depth of 8 or 32 bits per channel.
3. THE `manifest.json` SHALL reference `icons/icon-192.png` with `"sizes": "192x192"`, `"type": "image/png"`, and `"purpose": "any"`.
4. THE `manifest.json` SHALL reference `icons/icon-512.png` with `"sizes": "512x512"`, `"type": "image/png"`, and `"purpose": "any maskable"`, where the icon's safe zone content is contained within the central 80% of the image (the inner 410×410 pixel area) so that maskable cropping does not clip meaningful visual elements.
5. THE `manifest.json` SHALL NOT contain icon entries that use inline `data:` URI values.
6. WHEN a browser or OS requests the app icon for installation, THE App SHALL serve the file with a `Content-Type` response header value of `image/png`.
7. IF either `icons/icon-192.png` or `icons/icon-512.png` is missing or cannot be read at build time, THEN THE App SHALL produce an error indicating which icon file is absent and halt the build without deploying.

---

### Requirement 3: Apple Touch Icon for iOS Homescreen

**User Story:** As an iOS user who adds CalmClock to my homescreen via Safari, I want the app to display the correct icon, so that the homescreen shortcut looks polished and identifiable.

#### Acceptance Criteria

1. THE App SHALL include an `apple-touch-icon.png` file at the root of the project that is exactly 180×180 pixels, has a bit depth of 8 or 32 bits per channel, and uses the PNG format with the `.png` file extension.
2. THE `index.html` `<head>` SHALL include a `<link rel="apple-touch-icon" href="apple-touch-icon.png">` tag as a direct child of the `<head>` element, with no `sizes` attribute required.
3. WHEN a client requests the path `/apple-touch-icon.png`, THE App SHALL respond with the file contents and a `Content-Type` header value of `image/png`.
4. IF the `apple-touch-icon.png` file is absent or unreadable at the root of the project, THEN THE App SHALL be considered non-compliant and the build SHALL fail with an error indicating the missing icon file.

---

### Requirement 4: Corrected Sound Toggle Icon

**User Story:** As a user who has muted the app, I want the sound-off button to display a muted speaker icon, so that the button clearly communicates the current audio state.

#### Acceptance Criteria

1. WHILE the sound is OFF, THE Sound_Icon SHALL render an inline SVG depicting a speaker with a slash or an ×-mark through it (not a microphone).
2. WHILE the sound is ON, THE Sound_Icon SHALL render an inline SVG depicting a speaker emitting sound waves.
3. WHEN the user toggles the sound button, THE Sound_Icon SHALL update to reflect the new state within 100 milliseconds without a page reload.
4. THE Sound_Icon SVG SHALL use the same `stroke-width`, `viewBox`, and `stroke-linecap` values as the other icons in the top action bar to maintain visual consistency.
5. IF the sound state is undefined or uninitialised at page load, THEN THE App SHALL default to the sound-ON SVG representation until the state is explicitly set.

---

### Requirement 5: Session History and Statistics

**User Story:** As a returning user, I want to see how many focus sessions I have completed and the total time I have spent in deep focus, so that I can track my productivity over time.

#### Acceptance Criteria

1. WHEN a Session completes (breathing exercise finishes or is skipped), THE App SHALL append a session record to Session_History in `localStorage` containing the duration in whole minutes, a UTC ISO-8601 timestamp, and a boolean field indicating whether the breathing exercise was completed or skipped.
2. THE App SHALL persist a maximum of 90 session records in Session_History; IF a new record would cause Session_History to exceed 90 records, THEN THE App SHALL remove the oldest record before appending the new one.
3. WHEN the Stats_Panel becomes visible, THE Stats_Panel SHALL display the total count of all session records in Session_History as a whole number.
4. WHEN the Stats_Panel becomes visible, THE Stats_Panel SHALL display the total accumulated focus time derived from Session_History formatted as hours and minutes (e.g. 1 h 23 min), where any partial minute is truncated to the nearest whole minute.
5. WHEN the Stats_Panel becomes visible, THE Stats_Panel SHALL display the count of session records whose UTC ISO-8601 timestamp falls within the current calendar day in the device's local timezone as a whole number.
6. WHEN the user taps or clicks the stats icon in the top action bar, THE Stats_Panel SHALL become visible as an overlay within 300 milliseconds.
7. WHEN the Stats_Panel is visible and the user taps or clicks outside the panel boundary, THE Stats_Panel SHALL close within 300 milliseconds.
8. WHEN the Stats_Panel is visible and the user presses the Escape key, THE Stats_Panel SHALL close within 300 milliseconds.
9. IF Session_History contains zero records, THEN THE Stats_Panel SHALL display a message indicating no sessions have been completed yet, and the total count, accumulated time, and daily count values SHALL each display as zero.
10. WHEN the user activates the "Clear history" action inside the Stats_Panel, THE App SHALL display a confirmation prompt before removing any records.
11. WHEN the user confirms the "Clear history" action, THE App SHALL remove all records from Session_History in `localStorage` and THE Stats_Panel SHALL immediately update to reflect zero records.
12. IF Session_History data cannot be read from `localStorage` (corrupted or missing), THEN THE App SHALL initialise Session_History as an empty array and continue without throwing an uncaught exception.

---

### Requirement 6: Build and Deployment Pipeline

**User Story:** As a developer deploying CalmClock, I want a single command that produces a clean, deployment-ready static bundle, so that I can publish the app to any static web host without manual steps.

#### Acceptance Criteria

1. THE Build_Pipeline SHALL be defined in `package.json` as an npm script named `build`.
2. WHEN the `build` script is run and `dist/` already exists, THE Build_Pipeline SHALL remove all prior contents of `dist/` before copying new assets, so that the output directory reflects only the current build.
3. WHEN the `build` script is run, THE Build_Pipeline SHALL create `dist/` if it does not exist, and copy all deployable static assets (`index.html`, `manifest.json`, `sw.js`, `icons/`, `apple-touch-icon.png`) into it; after a successful build, all five entries SHALL be present under `dist/`.
4. WHEN the `build` script is run, THE Build_Pipeline SHALL NOT require any network access beyond npm package installation.
5. THE `dist/` directory SHALL be listed in `.gitignore` so that build output is not committed to source control.
6. THE App SHALL include a `netlify.toml` configuration file that sets `publish = "dist"` and `command = "npm run build"` so that the app can be deployed to Netlify without additional configuration.
7. THE App SHALL include a `.github/workflows/deploy.yml` GitHub Actions workflow that runs `npm run build` and deploys `dist/` to GitHub Pages on every push to the `main` branch.
8. WHEN the `build` script completes successfully, THE Build_Pipeline SHALL exit with code 0.
9. IF the `build` script encounters a file copy error, THEN THE Build_Pipeline SHALL log an error message identifying the failing asset to stderr and exit with a non-zero code without silently skipping remaining assets.

---

### Requirement 7: Haptic Feedback on Mobile

**User Story:** As a mobile user, I want the device to vibrate briefly when a session starts and ends, so that I receive a tactile cue without needing to look at the screen.

#### Acceptance Criteria

1. WHEN a focus session starts (user presses Begin or Resume), THE App SHALL trigger a single 30 ms vibration via the Vibration API.
2. WHEN a focus session transitions to the breathing exercise, THE App SHALL trigger a vibration pattern of `[40, 60, 40]` ms (two short pulses) via the Vibration API.
3. WHEN the breathing exercise completes and the completion screen is shown, THE App SHALL trigger a single 60 ms vibration via the Vibration API.
4. IF the Vibration API is not supported by the browser, THEN THE App SHALL skip the vibration call without throwing an uncaught exception and SHALL continue normal app operation.
5. WHILE the sound is OFF, THE App SHALL still trigger Haptics so that tactile feedback is independent of audio preference.
6. WHEN a new Haptics event is triggered while a prior vibration is still active, THE App SHALL cancel the prior vibration by calling `navigator.vibrate(0)` before triggering the new vibration pattern.

---

### Requirement 8: Custom Duration Input

**User Story:** As a user who prefers a non-preset focus duration, I want to enter a custom number of minutes, so that I can run a session length that fits my schedule.

#### Acceptance Criteria

1. THE Duration_Dock SHALL include a button labelled "Custom" positioned immediately after the 60 m preset button.
2. WHEN the user taps or clicks the "Custom" button, THE App SHALL replace the "Custom" button label with an inline numeric input field within the Duration_Dock, with focus placed on the input field automatically.
3. WHEN the user confirms a value by pressing Enter or by moving focus away from the input field, THE Validator SHALL accept integer values between 1 and 180 inclusive and reject all other values including decimals, negative numbers, zero, and non-numeric input.
4. IF the user confirms a value outside the range 1–180 or a non-numeric value, THEN THE Validator SHALL discard the invalid input, restore the "Custom" button label in place of the input field, and restore the previously active duration selection without displaying any error message or visual error state.
5. WHEN a valid Custom_Duration is confirmed, THE App SHALL set the selected duration to the confirmed integer value in minutes, update the timer display to show that duration in MM:SS format with seconds set to 00, and mark the "Custom" button as the active selection in the Duration_Dock.
6. WHEN a valid Custom_Duration is confirmed, THE App SHALL write the confirmed integer value to `localStorage` under the key `cc_duration`, overwriting any previously stored value.
7. WHILE the timer is in RUNNING or BREATHING state, THE App SHALL render the "Custom" button in a disabled state and ignore any tap or click events on it, consistent with the disabled behaviour applied to preset duration buttons in those states.
8. WHEN the user activates a preset duration button after a Custom_Duration has been set, THE App SHALL remove the active state from the "Custom" button and apply the active state to the selected preset button.
9. WHEN the App initialises and `localStorage` contains a `cc_duration` value that does not match any preset duration, THE App SHALL restore that value as the active Custom_Duration and mark the "Custom" button as the active selection in the Duration_Dock.
