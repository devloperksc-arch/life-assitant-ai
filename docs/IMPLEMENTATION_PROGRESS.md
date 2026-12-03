# TADASHI — Implementation Progress & File Map (Gate G0)

**Updated:** December 3, 2026

---

## 1. Branch Map & Verified Checksums

| Branch / Folder | HEAD SHA | Status |
|---|---|---|
| `main` | `aa1e54bb74be1d8ccbc79b420a4130f773f48833` | Stable standalone Windows production baseline (untouched). |
| `feat/pc-agent-m0-p0` (`Tadashi/`) | `1a92ab79045751b63840d905e04b696145f2c05e` + G0 docs | PC M0/P0 + M1 trusted executor complete; Gate G0 complete. |
| `android` (`android/`) | `a1a7cb0b26a8268357cce4c2f4a837621773deb5` + G0 docs | Android M0/M1 Capacitor foundation + debug APK built (`4.53 MB`); hardware device test pending. |
| `desktop` | `382a56f5275283d45ee7f4e080bdeffb083034f3` | Legacy frontend branch (untouched). |

---

## 2. PC Master Data Backup & Restore Drill (Gate G0)

- **Live Master File:** `data/tadashi-pc-db.json` (`18,893` bytes, schema version `1`)
- **Verified Backups:**
  - `data/backups/tadashi-pc-db.pre-m0.json`
  - `data/backups/tadashi-pc-db.g0-verified.json`
- **SHA256 (Live & Backup Match):** `01E14D6B49314F18A066D8B09FF906E450DA08D2C928A18BB7E3BDC3C54832E6`
- **Domain Counts Verified:** `memories: 0`, `connectors: 0`, `chatHistory: 2`, `user: 9`, `lifeState: 8`, `scheduleTemplate: 4`, `fitness: 7`, `nutrition: 2`, `finance: 9`, `study: 2`, `shopping: 3`, `relationships: 14`, `homeModule: 3`, `vehicle: 15`, `travel: 1`, `routines: 3`, `wellbeing: 5`, `digitalLife: 1`, `entertainment: 3`, `analytics: 7`, `updates: 4`, `tadashiMessages: 1`.
- **Restore Drill (`node scripts/backup-restore-drill.js`):** Passed — non-destructive copy to isolated temp directory matched SHA256 and every domain count identically.

---

## 3. Baseline Test Status (Gate G0)

- **PC (`feat/pc-agent-m0-p0`):**
  - `node scripts/test-p0-security.js` → **7/7 PASSED**
  - `node scripts/test-pc-agent-m1.js` → **8/8 PASSED**
  - `node scripts/audit-check.js` → **PASS**
  - `node scripts/backup-restore-drill.js` → **PASS**
- **Android (`android`):**
  - `npm run build` → **PASS** (`dist/` assembled)
  - `npm run test:android` → **6/6 PASSED** (`dist-android/TADASHI-LifeOS-debug.apk` verified)
  - `adb devices` → **0 attached devices/emulators** (real-device M1 validation still open)

---

## 4. Gate & Milestone Backlog

| Gate / Milestone | Status | Next Concrete Deliverable |
|---|---|---|
| **G0 — Audit, Backup & Shared Contracts** | **Done** | Shared `CROSS_DEVICE_CONTRACT_V1.md`, `INTEGRATION_DECISIONS.md`, schemas, restore drill. |
| **G1.0 — Android CI Actions Upgrade** | **Done** | Upgraded `.github/workflows/android-apk.yml` to Node-24-compatible actions (`d1e3b84`). |
| **G1.1 — Durable PC Master DB (SQLite WAL)** | **Done** | `MasterStore` (`node:sqlite` WAL, schema v2) + idempotent `migrate-g1.js` (`8/8` tests passing). |
| **Android M1 Physical Validation** | **Blocked on hardware** | Install `TADASHI-LifeOS-debug.apk` on user's Android device / AVD and verify launch, back button, restart & Keystore persistence. |
| **G1.2 — Trusted `/v1` Sync Gateway & Pairing** | **Next** | Separate authenticated `/v1/*` sync listener, QR pairing (`<=180s`), push/pull/conflicts, revocation. |
| **PC M2 — Scoped Filesystem Adapter** | **Pending** | `server/src/agent/filesystem-adapter.js` + root grant UI + symlink/traversal tests. |
| **Android M2 — Gemini Conversational + Voice** | **Pending** | Authenticated Gemini provider + push-to-talk STT + Android TTS. |
| **PC M3 / Android M3** | **Pending** | Isolated Chrome adapter (PC) + native Android reminders/calendar/app-intent executor. |
| **PC M4 / Shared M4 / Shared M5** | **Pending** | Antigravity task hub + personal memory UI + real OAuth/Android connectors. |
| **PC M5 / Shared M6 / M7 / M8** | **Pending** | Multi-step orchestration, full cross-device sync QA, proactive WorkManager alerts, signed release builds. |

---

## 5. Dependency Backlog

- **PC G1:** Durable SQLite driver (Node 24 built-in `node:sqlite` or `better-sqlite3` — verify Node `v24.22.1` `node:sqlite` availability with zero native compile issues first!).
- **PC M3:** `playwright` or Chrome CDP controller using an isolated Tadashi browser profile.
- **Android G1/M2/M3:** Android encrypted SQLite plugin (SQLCipher/Keystore-encrypted DB), native SpeechRecognizer/TTS bridge, WorkManager & Calendar/Notification permission flows.
- **Transport (G1/M6):** Tailscale / local TLS certificate configuration for Android↔PC sync without public port exposure.
