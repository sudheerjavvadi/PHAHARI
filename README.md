# PRAHARI — Android Frontend Demo

**Status:** Complete P0 + P1 + P2 baseline verified on Android 16 (API 36) emulator (`prahari_phone`) and Jest/RNTL.  
**Resume checkpoint:** Commit after README handoff on `main` branch. Metro and emulator stopped cleanly; temporary emulator settings restored (`font_scale=1.0`, `density=420`, `night=no`).

## Executive Summary
PRAHARI is an original, calm, accessibility-first React Native / Expo Android **frontend demo** that helps users review and understand why a synthetic SMS preview, email preview, or call metadata record may deserve caution.

- **Frontend demo only:** Every sample screen visibly displays `"Demo mode - sample data"`. Live monitoring is unavailable; PRAHARI warns and explains, never blocks or deletes real communications.
- **Zero sensitive permissions:** Requests no SMS, call-log, contacts, camera, microphone, location, phone-state, notification-listener, or accessibility permissions.
- **Strict architecture:** Thin Expo Router routes (`app/`) → feature screens (`features/`) → domain models/contracts & Zustand store (`domain/`, `stores/`) → injected async adapters (`data/`, `providers/compositionRoot.ts`). ESLint enforces that views never import fixtures or concrete adapters directly.
- **Locale:** UK English (`i18n/enGB.ts`); India localisation-ready structure. Targets Android 10+ (`minSdkVersion: 29`, `compileSdkVersion: 37`, `targetSdkVersion: 36`).

## Architecture & ADR Summary
- **Stack:** Expo SDK 58 (`~58.1.4`), React Native `0.88.2`, React `19.3.1`, Expo Router (`~58.1.1`), Zustand (`^5.1.0`), strict TypeScript (`~6.0.3`), native StyleSheets, single icon family (`Ionicons` via `@expo/vector-icons`), `react-native-svg` (`15.16.0`), Jest 30 / RNTL v14.
- **ADR-1 — In-memory repository lifecycle:** Uses `InMemoryEventRepository` and `InMemoryPreferencesRepository` with no SQLite, backend, auth, or cloud sync. Restarts return to Welcome with the original 17 synthetic sample records, disclosed in `Settings → Data & privacy`.
- **ADR-2 — Consent & capability separation:** `consentStatus`, `simulatedPermissions`, `channelPaused`, and `actualCapability` are modelled independently. Granting simulated permission or pausing a channel never claims live monitoring is available.
- **ADR-3 — Race-safe pagination & typed errors:** Monotonic sequence counters (`listRequestSeq`, `summaryRequestSeq`) reject stale async responses; failures preserve existing rows; mutations refresh full-scope summary counts; typed errors cover `not_found | unavailable | timeout | invalid_data | unknown`.
- **ADR-4 — React 19.3.1 pin (`expo-doctor` compatibility note):** `expo-doctor` expects `react@19.3.0` from SDK 58's bundled module manifest. When `react@19.3.0` is specified, npm 11 resolves the `peerOptional react-dom@"*"` edge on `expo@58.1.4` to `react-dom@19.3.1`, which requires `peer react@"^19.3.1"` and fails with `ERESOLVE` unless forced. Pinning `react@19.3.1` satisfies both `react-native@0.88.2` (`peer react@"^19.3.0"`) and `react-dom@19.3.1` cleanly with zero `--force` or `--legacy-peer-deps`. No incompatible downgrade was forced.
- **ADR-5 — Brand mark ("Lookout Bubble"):** Original minimalist speech bubble enclosing a watchtower arch and beacon dot (no surveillance eyes, padlocks, tick shields, gradients, or emojis). Assets generated in `assets/` (`icon.png`, `adaptive-icon-foreground.png`, `adaptive-icon-monochrome.png`, `splash-icon.png`, `splash-icon-dark.png`).

## Route & Action Matrix

| Route | Feature Module | Priority | Key Actions / Test Coverage |
|---|---|---|---|
| `/` | `app/index.tsx` | P0 | Splash mark + auto-route to `/welcome` (fresh launch) or `/(tabs)/home` |
| `/welcome` | `features/onboarding/WelcomeScreen.tsx` | P0 | `Continue` → `/privacy`; `Explore demo` → Home without consent (`tests/screens.test.tsx`) |
| `/privacy` | `features/onboarding/PrivacyScreen.tsx` | P0 | `Accept & continue` → `/permissions`; `Not now` → limited Home (`tests/screens.test.tsx`) |
| `/permissions` | `features/onboarding/PermissionsScreen.tsx` | P0 | Simulate grant/deny/revoke per channel while actual capability stays unavailable (`tests/screens.test.tsx`) |
| `/(tabs)/home` | `features/home/HomeScreen.tsx` | P0/P1 | Demo banner, unavailable status, count (17) & date window, dismissible bank alert preview, up to 3 recent elevated events, channel rows (`tests/screens.test.tsx`) |
| `/(tabs)/activity` | `features/activity/ActivityScreen.tsx` | P0 | `FlatList`, search alias/category, channel/risk/date filters, sort/reset, cursor pagination, delete one confirm/cancel, clear all confirm/cancel, empty vs no-matches vs error retry (`tests/screens.test.tsx`, `tests/store.test.ts`) |
| `/event/[id]` | `features/events/EventDetailScreen.tsx` | P0 | All 4 risks, score band (never probability; `null` for inconclusive), findings, unavailable checks, rule version, defanged `.example` text, delete/back, invalid ID fallback (`tests/screens.test.tsx`) |
| `/(tabs)/protection` | `features/protection/ProtectionScreen.tsx` | P0 | Per-channel status/limits, human-friendly simulated permission labels, pause/resume preference separate from actual capability (`tests/screens.test.tsx`) |
| `/channel/[channel]` | `features/channels/ChannelListScreen.tsx` | P1 | Shared SMS/Email/Calls list; call metadata-only note; invalid channel fallback |
| `/(tabs)/settings` | `features/settings/SettingsScreen.tsx` | P0 | Navigation to Data & privacy, Simulated permissions, Accessibility, About & help |
| `/settings/data-privacy` | `features/settings/DataPrivacyScreen.tsx` | P0 | Consent review/revoke confirm, retention preference, remote checks off/unavailable, in-memory lifecycle explanation (`tests/screens.test.tsx`) |
| `/settings/accessibility` | `features/settings/AccessibilityScreen.tsx` | P1 | Theme mode (`system`/`light`/`dark`), simplified guidance toggle, large-text reminder, system reduced-motion indicator |
| `/settings/about` | `features/settings/AboutScreen.tsx` | P1 | Version `0.1.0`, purpose, explicit limitations, UK English / India localisation note |

## Permissions, Exclusions & Merged Manifest Findings
- **Approved with exclusions:** **Storybook excluded.** All other Section 0 permissions approved.
- **No-go exclusions preserved:** No accounts, backend, SQLite, auth, cloud sync, caregiver/parental controls, payments, antivirus, WebView in app UI, clickable suspicious links, real communication content, analytics/ads/telemetry, release signing, uploads, or pushes.
- **App manifest (`android/app/src/main/AndroidManifest.xml`):** Explicitly sets `tools:node="remove"` for `READ_SMS`, `RECEIVE_SMS`, `SEND_SMS`, `READ_CALL_LOG`, `WRITE_CALL_LOG`, `READ_CONTACTS`, `WRITE_CONTACTS`, `RECORD_AUDIO`, `CAMERA`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `READ_PHONE_STATE`, `POST_NOTIFICATIONS`, `SYSTEM_ALERT_WINDOW`, `BIND_NOTIFICATION_LISTENER_SERVICE`, `BIND_ACCESSIBILITY_SERVICE`.
- **Actual merged debug manifest (`processDebugMainManifest`):**
  - Permissions: `INTERNET`, `VIBRATE`, `ACCESS_NETWORK_STATE`, `ACCESS_LOCAL_NETWORK`, `CHANGE_WIFI_MULTICAST_STATE`, `com.prahari.demo.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, legacy `READ_EXTERNAL_STORAGE`/`WRITE_EXTERNAL_STORAGE` (`maxSdkVersion="32"`), and **`SYSTEM_ALERT_WINDOW` (re-added strictly by `android/app/src/debug/AndroidManifest.xml` for React Native debug overlay — not present in main manifest).**
  - `usesCleartextTraffic="true"` in debug manifest only for local Metro.
  - Exported components (`debug`): `com.prahari.demo.MainActivity` (required launcher), plus debug/tooling activities `DevLauncherActivity`, `AuthActivity`, `PreviewActivity`, and `ProfileInstallReceiver`.
  - **Sensitive SMS/call/contacts/location/camera/mic/notification-listener/accessibility permissions in merged debug APK: NONE.**
- **Note on autolinked SDK 58 module:** `expo-dom-webview` is bundled/autolinked transitively by Expo SDK 58 CLI/deps even though PRAHARI never imports or renders any WebView.

## Environment & Tool Versions
- **Workspace path note:** Directory name retains a trailing space (`/home/gaddy/Documents/prahari-fend `). Renaming inside the sandbox failed because the parent mount `/home/gaddy/Documents` is read-only; Gradle 9.4.1, CMake, NDK, Metro, and Jest all succeeded cleanly despite the trailing space.
- **Host:** Linux x86_64 (`6.12.121+deb13-amd64`), 8 cores, 15 GiB RAM, 12 GiB swap, `/dev/kvm` available, **89 GiB free** on `/dev/nvme0n1p2` after SDK/AVD/build.
- **Toolchain:** Node `v24.24.0`, npm `11.21.3`, OpenJDK `21.0.13.1`, Gradle `9.4.1`, `adb` `1.0.41` (`37.0.3-16887417`), NDK `27.1.12297006`, `platforms;android-37.0`, `build-tools;37.0.0`, `system-images;android-36;google_apis;x86_64`.
- **AVD:** `prahari_phone` (`pixel_6`, Android 16 / API 36, 1080×2400 @ 420dpi, 2 cores, 2048 MB RAM; pre-existing `cleantv-tv` AVD untouched).

## UX, Accessibility & Theme Contrast
- **WCAG 2.1 AA verified programmatically (`tests/themeContrast.test.ts`):** All 26 tested light & dark pairs pass ≥ 4.5:1 (minimum **6.84:1** light suspicious fg on tint; light text on bg **16.26:1**; dark text on bg **14.95:1**).
- **Accessible components:** 48dp minimum touch targets (`layout.minTouchTarget`), semantic `testID`s, `accessibilityRole`/`accessibilityLabel`/`accessibilityState`, `RiskBadge` always combines icon + words + theme colour, `maxFontSizeMultiplier` up to `2.0`, system `reduceMotion` respected.
- **Human review status:** Self-review completed against captured screenshots; **human usability & live TalkBack screen-reader review remain pending.**

## Future Backend / API Seam
No endpoints or auth are invented. The single seam lives in `domain/repositories.ts` and `data/mappers/eventApiMapper.ts`:
- `EventRepository`: `list(query)` → `{ items, nextCursor, total, fullScopeTotal, referenceTimeIso }`, `getById(id)`, `deleteById(id)`, `clearAll()`.
- `CapabilityProvider`, `PreferencesRepository`, `AssessmentProvider` (returns `unavailable` in demo).
- `mapRawPayloadToThreatEvent(payload)` accepts snake_case or camelCase fields and validates strictly via `validateThreatEvent`.
- **Open backend questions before integration:** (1) server cursor signing/expiry format, (2) whether `score` bands remain fixed 0–19 / 20–59 / 60–100 across rule versions, (3) retention policy enforcement responsibility for deleted/expired events.

## Run & Verification Commands
```bash
npm run validate:frontend          # tsc --noEmit && eslint . --max-warnings=0 && jest --watchAll=false --runInBand
npm run typecheck                  # Strict TypeScript check
npm run lint                       # ESLint with --max-warnings=0 & view-boundary import restrictions
npm run test                       # Jest/RNTL non-watch suite
EXPO_NO_TELEMETRY=1 npx expo prebuild --platform android --no-install
cd android && ./gradlew assembleDebug -PreactNativeArchitectures=x86_64 --no-daemon
EXPO_NO_TELEMETRY=1 npx expo start --dev-client --port 8081
```
Debug APK path (dev-client build; requires Metro for JS bundle): `android/app/build/outputs/apk/debug/app-debug.apk` (**125 MB**). No release signing performed.

## Dependency Audit Findings (23 Moderate Entries → 8 Unique Advisories)
`npm audit --omit=dev --json` reports **0 critical, 0 high, 0 low, 0 info, and 23 moderate** entries (20 transitive + 3 direct package edges affected transitively). All fixes offered by npm require **breaking `--force` downgrades** and were intentionally NOT applied:

| Root Package | Transitive / Affected Edges | Unique GHSA Advisories | Forced Fix (Skipped) | Runtime Impact in PRAHARI Demo |
|---|---|---|---|---|
| `css-what` (`>=2.0.0 <8.1.0`) | `css-select` → `react-native-svg` | `GHSA-2xp8-p559-r942`, `GHSA-4x64-245j-54h4`, `GHSA-9j36-46c5-8qff` (3 moderate) | `react-native-svg@10.0.0` (breaking) | **Negligible** — renders only the static trusted internal `<Svg>` brand mark; no untrusted CSS/SVG input is parsed |
| `glob` (`<=14.0.5`) | `jest`, `@jest/core`, `@jest/expect`, `@jest/globals`, `@jest/reporters`, `@jest/transform`, `babel-jest`, `babel-plugin-istanbul`, `jest-circus`, `jest-cli`, `jest-config`, `jest-resolve-dependencies`, `jest-runner`, `jest-runtime`, `jest-snapshot`, `test-exclude` | `GHSA-3g3m-2fjr-6pw4`, `GHSA-c6wh-w8c3-cv3g`, `GHSA-qxr8-q827-836c` (3 moderate) | `jest@30.4.2` (breaking) | **None at runtime** — test/build tooling only (surfaced under `--omit=dev` via Jest peer/transitive graph) |
| `minimatch` (`>=7.0.0 <=11.0.7`) | `@expo/fingerprint` → `expo` | `GHSA-c859-jr93-m5j4`, `GHSA-g3hv-75wg-m249` (2 moderate) | `expo@52.0.49` (breaking) | **None at runtime** — CLI build-time fingerprinting only |

## Validation Gate Table

| Gate | Status | Details / Exits / Evidence |
|---|---|---|
| Preflight & compatibility | **PASS** | Node 24.24.0 / Java 21.0.13.1 / Gradle 9.4.1 / Expo SDK 58 / RN 0.88.2 / NDK 27.1.12297006 verified; 89 GiB free remaining |
| Brand & design tokens | **PASS** | Original Lookout Bubble mark (`assets/*.png`, `components/BrandMark.tsx`); 26/26 contrast pairs ≥ 4.5:1 (`tests/themeContrast.test.ts`) |
| P0 & P1 screens/flows | **PASS** | All P0 and P1 routes verified on emulator & RNTL; thin routes, strict boundaries, 17 deterministic fixtures (16 in 7d to 19 Dec 2026 12:00 UTC, `evt-002` high) |
| Data contracts & races | **PASS** | `tests/repositoryContract.test.ts` + `tests/store.test.ts` (pagination, dedupe, 500 rows, malformed dates, typed failures, stale race rejection) |
| Typecheck / lint / tests | **PASS** | `npm run validate:frontend` exit `0` — TS `0` errors, ESLint `0` errors / `0` warnings, Jest **5/5 suites, 48/48 tests passed** (`2.849 s`) |
| `expo-doctor` & `npm audit` | **PASS (documented)** | `expo-doctor` **19/20** (`react@19.3.1` root-cause verified via `npm explain`); `npm audit --omit=dev` **0 critical/high**, 23 moderate entries (8 unique GHSAs above; no `--force` downgrades) |
| Android build & launch | **PASS** | `./gradlew assembleDebug -PreactNativeArchitectures=x86_64 --no-daemon` **BUILD SUCCESSFUL** (`669` tasks, `12m 54s`); installed & launched `com.prahari.demo/.MainActivity` on `emulator-5554` (API 36); **0 fatal crashes** |

---

## M4 — CyberCore Offline Detection Engine (`backend/detection-engine/`)
- **Library & CLI:** `cybercore` Python package + `python -m cybercore` stdin JSON CLI (no input echo), deterministic offline rules, and `LinearModelArtifact` scoring.
- **Models & Parity:** `sms_linear_v1.json` (`290,454` B, Accuracy `0.9870`, PR-AUC `0.9831`, F1 `0.9519`) and `url_linear_v1.json` (`215,966` B, Accuracy `0.9971`, PR-AUC `0.9988`, F1 `0.9972`) with TypeScript (`android_adapter/ts/`) and Kotlin (`android_adapter/kotlin/`) offline inference adapters.
- **Validation & Benchmarks:** `23/23` pytest tests passing (including Python-vs-TypeScript parity on 15 golden fixtures and static security/PII checks); p95 inference latency `0.313 ms` (target `<= 200 ms`). See `backend/detection-engine/README.md` and `backend/detection-engine/INTEGRATION.md`.

---

## M5 — Core FastAPI Backend (`backend/core/`, `backend/contracts/m5/v1/`)
- **Demo & Real M4 Adapter:** `python scripts/demo.py` (self-test) and `python scripts/demo.py --serve` (`127.0.0.1:8000`, `/docs`). Toggle `PRAHARI_DETECTOR_MODE=cybercore_m4|demo` and `PRAHARI_SYNC_ENABLED=true|false`.
- **Verification:** `5/5` pytest tests passing (security guards 401/413/415/422/503, replay/conflict/tombstone/3-page pull/account isolation, and live HTTP Node E2E via `backend/contracts/m5/v1/m5SyncTransport.ts`); route p95 latencies `4.296–11.640 ms` (`0` errors, `70.57 MB` peak RSS).
| Visual & accessibility captures | **PASS (human review pending)** | **20 genuine full-size emulator captures** in `evidence/` (`01-splash.png` → `20-activity-no-matches.png`), visually inspected; fixed baseline alignment, `Not set` label, and short stack headers; live TalkBack human audit pending |
| Merged manifest & privacy | **PASS (debug note)** | Zero sensitive SMS/call/contacts/location/camera/mic/listener permissions; `SYSTEM_ALERT_WINDOW` noted strictly in `src/debug/AndroidManifest.xml` |
| Maestro E2E | **NOT RUN** | Maestro not installed; manual ADB/UIAutomator walkthrough executed across all P0 & P1 screens and interactive flows |
| P2 performance & APK | **PASS (measured)** | Repo baseline (`tests/perfProfile.test.ts`): `repo.list(17)=0.00 ms`, `repo.list(500)=1.00 ms`. Emulator (`prahari_phone`, API 36, debug dev-client): cold start `4320 ms` (1st bundle) / `2131 ms` (cached), hot resume `279 ms`, memory `333,567 KB` PSS / `443,968 KB` RSS. Standalone release APK not built (excluded). |

## Real Emulator Walkthrough Evidence (`evidence/`)
1. `01-splash.png` — Branded Lookout Bubble splash on `#F6F5F1`
2. `02-welcome.png` — Welcome screen (`Continue` / `Explore demo`, demo banner, UK English note)
3. `03-privacy.png` — Privacy boundaries (`Accept & continue` / `Not now`)
4. `04-permissions.png` — Simulated permissions (separate from actual unavailable capability)
5. `05-home-light.png` — Home light mode (17 sample records, `28 Nov – 19 Dec`, aligned stats, dismissible bank alert)
6. `06-detail-high.png` — `evt-002` (`MetroBank-Alert`, High risk, rule score `86 / 100`)
7. `07-activity.png` — Activity search/filter chips, `Showing 17 of 17 sample`, `Clear all`, row delete buttons
8. `08-detail-inconclusive.png` — `evt-004` (`noreply@notice[.]example`, Inconclusive, score unavailable)
9. `09-protection.png` — Protection (`Actual capability: Unavailable in demo`, `Simulated permission: Not set`, ready controls)
10. `10-data-privacy.png` — Data & privacy (consent accepted, remote checks off, in-memory lifecycle, retention preference)
11. `11-home-dark.png` — Home dark mode (`#0F1A1F` / `#16262D` / `#67C1D6`)
12. `12-welcome-large-font.png` — Welcome at `1.8×` system font scale (zero clipping inside PRAHARI UI)
13. `13-welcome-narrow-320dp.png` — Welcome at `320dp` effective width (540dpi)
14. `14-settings.png` — Settings root tab (`Data & privacy`, `Simulated permissions`, `Accessibility`, `About & help`)
15. `15-accessibility.png` — P1 Accessibility (`System`/`Light`/`Dark`, `Simplified guidance`, `Large text reminder`, `Reduced motion`)
16. `16-about.png` — P1 About & help (`0.1.0`, purpose, 5 explicit limitations, UK English / India localisation)
17. `17-protection-paused.png` — Protection after toggling SMS **Pause preference** (`Demo preference: Paused`, `Resume preference`, actual capability unchanged)
18. `18-channel-call.png` — P1 Calls channel list (metadata-only boundary, 3 reserved demo calls, zero identity claims)
19. `19-delete-confirm-dialog.png` — Native delete confirmation modal (`Delete this demo record?`, `Cancel` / `Delete record`)
20. `20-activity-no-matches.png` — Activity search returning distinct `No matching sample events` (`Showing 0 of 0 (17 total)`)

## Known Risks & 3 Recommended Next Steps
- **Risks:** (1) `expo-dev-client` debug APK requires Metro and includes debug-only `SYSTEM_ALERT_WINDOW` / cleartext traffic; (2) trailing space in `/home/gaddy/Documents/prahari-fend ` remains a minor portability hazard for third-party scripts; (3) human TalkBack & real-device usability testing with older/non-technical readers has not yet been performed.
- **Next Steps:**
  1. Conduct human TalkBack + older-adult usability walkthrough on a physical Android 10+ device (and rename the local folder outside the sandbox to remove the trailing space).
  2. Install Maestro locally and automate the 4 core E2E flows (onboarding, filter/detail/back, delete/clear/cancel, pause/revoke) against `com.prahari.demo`.
  3. Build an offline standalone preview APK (`--variant release` or bundled JS without dev-client) once backend API contracts and signing governance are approved outside demo scope.
"# PHAHARI" 
