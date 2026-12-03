# TADASHI — Implementation Progress & File Map (Gate G0 – G1.4)

**Updated:** December 3, 2026

---

## 1. Branch Map & Verified Checksums

| Branch / Folder | Base SHA | Status |
|---|---|---|
| `main` | `aa1e54bb74be1d8ccbc79b420a4130f773f48833` | Stable standalone Windows production baseline (untouched). |
| `feat/pc-agent-m0-p0` (`Tadashi/`) | `2375fae98d6377874092c3bf83aebfd1d33892b3` + G1 docs | PC M0/P0 + M1 + G1.1 SQLite WAL `MasterStore` + G1.2 `/v1` sync gateway & QR pairing complete. |
| `android` (`android/`) | `d1e3b84740a2ac6ce24b43e9d5a11df4d176c79e` + G1.3/G1.4 | Android M0/M1 + G1.0 Node 24 Actions + G1.3 SQLCipher encrypted replica & WorkManager + G1.4 Contract V1 sync; debug APK built (`28.23 MB`); physical hardware test pending. |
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

## 3. Verification Status (G0 – G1.4)

- **PC (`feat/pc-agent-m0-p0`):**
  - `npm run build` → **PASS** (`dist/` assembled)
  - `node scripts/audit-check.js` → **PASS**
  - `node scripts/backup-restore-drill.js` → **PASS**
  - `node scripts/test-cross-device-contract.js` → **PASS**
  - `node scripts/test-p0-security.js` → **7/7 PASSED**
  - `node scripts/test-pc-agent-m1.js` → **8/8 PASSED**
  - `node scripts/test-g1-master-migration.js` → **8/8 PASSED** (`node:sqlite` WAL `MasterStore` + schema v3 + transactional migration + `VACUUM INTO`)
  - `node scripts/test-g1-sync-gateway.js` → **7/7 PASSED** (`/v1` sync gateway, QR pairing, scopes, exact-once `opId`, CAS conflict, restart persistence, immediate revocation)
  - `node scripts/test-pc-vault.js` → **5/5 PASSED**
  - `node scripts/test-connectors.js` → **8/8 PASSED**
- **Android (`android`) & Cross-Device E2E:**
  - `npm run build` → **PASS** (`dist/` assembled)
  - `node scripts/audit-check.js` → **PASS**
  - `node scripts/test-cross-device-contract.js` → **PASS**
  - `node scripts/test-phase4.js` → **9/9 PASSED**
  - `node scripts/test-pc-vault.js` → **5/5 PASSED**
  - `npm run test:android` → **6/6 PASSED** (`dist-android/TADASHI-LifeOS-debug.apk`, `28.23 MB` / `29,604,667` bytes, SHA256 `F24862EAA66F491A6EBC15118CBA63D685E28CC9F5F766B1BB203B81317AAFA7`)
  - `node scripts/test-android-g1-sync.js` → **5/5 PASSED** (`TadashiLocalStore` + `TadashiEncryptedDbPlugin.java` SQLCipher + `TadashiSyncWorker.java` WorkManager + fail-closed recovery guards)
  - `node scripts/test-g1-end-to-end.js` → **7/7 PASSED** (real PC `MasterStore` + `V1Gateway` paired with Android `SyncEngine` + `TadashiLocalStore`)
  - `adb devices` → **0 attached devices/emulators** (real Android hardware verification open)

---

## 4. Gate & Milestone Backlog

| Gate / Milestone | Status | Concrete Deliverable / Notes |
|---|---|---|
| **G0 — Audit, Backup & Shared Contracts** | **Done** | Shared `CROSS_DEVICE_CONTRACT_V1.md`, `INTEGRATION_DECISIONS.md`, schemas, restore drill. |
| **G1.0 — Android CI Actions Upgrade** | **Done** | `.github/workflows/android-apk.yml` upgraded to Node 24 compatible actions + runs `test-android-g1-sync.js`. |
| **G1.1 — Durable PC Master DB (SQLite WAL)** | **Done** | `MasterStore` (`node:sqlite` WAL, schema v3) + idempotent `migrate-g1.js`. |
| **G1.2 — Trusted `/v1` Sync Gateway & Pairing** | **Done** | Authenticated `/v1/*` sync listener (`server/src/sync/v1-gateway.js`), QR pairing (`<=180s`), push/pull/conflicts, revocation. |
| **G1.3 — Android Encrypted SQLite Replica** | **Done (Automated / Build)** | `TadashiEncryptedDbPlugin.java` (`sqlcipher-android:4.6.1`, Keystore-wrapped passphrase), `TadashiSyncWorker.java` (WorkManager), `android-local-store.js`. Physical device check pending. |
| **G1.4 — End-to-End Two-Way Sync & Conflict UI** | **Done (Automated / E2E)** | Contract V1 `SyncEngine` 9-state machine, offline outbox, CAS conflict UI, recovery guard, `test-g1-end-to-end.js` 7/7 pass. |
| **Android M1 + G1 Physical Validation** | **Blocked on hardware** | Install `TADASHI-LifeOS-debug.apk` on physical Android phone / AVD and verify SQLCipher open/restart persistence, LAN/Tailscale QR pairing, and WorkManager sync. |
| **PC M2 — Scoped Filesystem Adapter** | **Pending** | `server/src/agent/filesystem-adapter.js` + root grant UI + symlink/traversal tests. |
| **Android M2 — Gemini Conversational + Voice** | **Pending** | Authenticated Gemini provider + push-to-talk STT + Android TTS. |
| **PC M3 / Android M3** | **Pending** | Isolated Chrome adapter (PC) + native Android reminders/calendar/app-intent executor. |
| **PC M4 / Shared M4 / Shared M5** | **Pending** | Antigravity task hub + personal memory UI + real OAuth/Android connectors. |
| **PC M5 / Shared M6 / M7 / M8** | **Pending** | Multi-step orchestration, real-device cross-device soak QA, proactive WorkManager notifications, signed release builds. |
