# TADASHI — Android Implementation & Acceptance Checklist

---

## Build, Test & Lint Commands

- **Web/Dist Production Build:** `npm run build` (`node scripts/build-vercel.js`)
- **CSS Rebuild:** `npm run build:css` (`tailwindcss -i src/input.css -o css/tailwind.css --minify`)
- **HTML/DOM Audit Check:** `node scripts/audit-check.js`
- **Desktop / Backend Regression Tests:**
  - `node scripts/test-phase2.js` through `node scripts/test-phase7.js`
  - `node scripts/test-pc-vault.js`
  - `node scripts/test-connectors.js`
  - `node scripts/test-update-engine.js`
  - `node scripts/test-vercel-endpoints.js`
  - `node scripts/verify-page-loading.js` (with `node scripts/static-server.js` running)
- **Capacitor Sync & Android Build (added in M1):**
  - `npm run android:sync` (`npm run build && npx cap sync android`)
  - `npm run android:apk` (builds `android/app/build/outputs/apk/debug/app-debug.apk` via Gradle)

---

## Milestone Checklist

### M0 — Audit, Safety, and Test Baseline
- [x] Record branch SHA (`b940bf0`) and verify findings against actual source files
- [x] Document mobile vs desktop gap analysis (`docs/android-audit.md`)
- [x] Document module boundaries and PC-authoritative sync contract (`docs/android-architecture.md`)
- [x] Run baseline regression checks (`audit-check.js`, `test-phase4.js`, `test-pc-vault.js`)
- [x] Define non-destructive migration & rollback plan

### M1 — Native Android Foundation
- [x] Pin and initialize Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`) with App ID `com.tadashi.lifeos`
- [x] Configure app icons, splash screen, dark theme, status bar, hardware back button, and cleartext/LAN network security config
- [x] Preserve all 23 domains on mobile and fix duplicate-ID rendering & dead buttons in `#mobile-app`
- [x] Add Android-ready mobile screen navigation (Focus/Today, Chat/Voice, Domains, Tasks/Flow, Memory, Connectors, Activity, Settings/PC Sync)
- [x] Add `SecureStorage` adapter (`js/assistant/secure-storage.js` + native `TadashiSecureStoragePlugin.java` AndroidKeyStore AES-256-GCM) and configurable PC Sync URL (avoiding `127.0.0.1` trap on Android)
- [x] Build installable debug APK (`dist-android/TADASHI-LifeOS-debug.apk`) locally and add GitHub Actions workflow + signing instructions
- [x] Verify desktop & backend regression suite passes with zero breakage
- [ ] Verify APK launch, restart persistence, and Keystore behavior on a real Android device or emulator (`adb devices` currently empty)

### M2 — Gemini Conversational & Voice Engine
- [ ] Authenticated Gemini `ModelProvider` proxy (preserving OmniRoute/FreeLLMAPI)
- [ ] Persistent multi-turn conversations, bounded context retrieval, streaming/retry/cancel
- [ ] Push-to-talk speech recognition + Android TTS (English/Hindi/Hinglish)

### M3 — Agent Execution Engine
- [ ] Tool schema, capability check, risk tier, approval gate, idempotency key, audit trail
- [ ] Verified local tasks, reminders, notes, calendar reads/approved writes, app-opening intents

### M4 — Personal Memory Engine
- [x] Encrypted SQLCipher replica (`TadashiEncryptedDbPlugin.java` + `TadashiLocalStore` + AES-256 Keystore key) with origin device, mutation outbox, and tombstones (unit + E2E verified; physical Android hardware check pending)
- [ ] "What Tadashi Knows About Me" UI (inspect, edit, export, delete, pause learning)

### M5 — Connector Ecosystem
- [ ] Standardized `Connector` SDK (`connect`, `scopes`, `sync`, `disconnect`, `deleteImportedData`)
- [ ] End-to-end Calendar + Health Connect / OAuth PKCE connectors

### M6 — Cross-Device Sync & PC Capabilities
- [x] QR challenge device pairing + Keystore token + revocation enforcement (`/v1/pairing/*`, `/v1/devices/*`)
- [x] Durable outbox + idempotent batch push + monotonic cursor pull + conflict UI (`/v1/sync/push`, `/v1/sync/pull`, `/v1/sync/conflicts*`)
- [x] Cross-Device Sync Contract V1 Acceptance Tests (`node scripts/test-android-g1-sync.js` + `node scripts/test-g1-end-to-end.js`):
  - [x] Pair new Android device; verify revocation blocks future sync
  - [x] Create task + memory offline on Android -> store in SQLCipher replica -> flush on PC online -> verify exactly-once commit
  - [x] Edit task on PC -> verify update arrives on Android (`pullChanges`)
  - [x] Edit same memory offline on both devices -> verify conflict UI with zero silent data loss
  - [x] Delete memory on one device -> verify tombstone propagates without resurrection
  - [x] Replay duplicate/failed sync requests -> verify idempotency and cursor correctness
  - [ ] Verify physical LAN + Tailscale sync + unified notification delivery on real Android hardware

### M7 — Proactive Assistance
- [x] WorkManager background sync worker (`TadashiSyncWorker.java`) wired for periodic replica wakeups
- [ ] Quiet hours, notification rate limits, and trigger explanations

### M8 — Security, Polish & Release
- [ ] Remove dev secret fallbacks, enforce token expiry/rotation, full threat-model review
- [ ] Release signing guide + reproducible AAB/APK build

---

## Rollback Procedure
1. Desktop `main` branch and `Tadashi/` folder remain completely untouched.
2. Every milestone is committed separately on `android` (`git revert <sha>` rolls back cleanly).
3. Local PC DB (`data/tadashi-pc-db.json`) is backed up before any schema migration in M4/M6.
