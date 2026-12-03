# TADASHI — Cross-Device Integration Decisions (Gate G0)

**Date:** December 3, 2026  
**Baseline Branches:**
- `main`: `aa1e54bb74be1d8ccbc79b420a4130f773f48833` (installed standalone Windows baseline; kept stable)
- `feat/pc-agent-m0-p0`: `1a92ab79045751b63840d905e04b696145f2c05e` (PC P0 security + M1 trusted executor)
- `android`: `a1a7cb0b26a8268357cce4c2f4a837621773deb5` (Android M0/M1 Capacitor foundation + debug APK)
- `desktop`: `382a56f5275283d45ee7f4e080bdeffb083034f3` (legacy frontend branch; untouched)

---

## 1. Authoritative Identity & Data Ownership Decisions

| Decision ID | Topic | Final Decision |
|---|---|---|
| **ID-001** | **Single Logical Tadashi** | Both Windows PC and Android expose one logical Tadashi persona, profile, memory graph, task list, and activity history under one canonical `userId` (`user_owner_krishna` or configured primary user ID). |
| **ID-002** | **PC-Authoritative Master DB** | The standalone Windows PC hosts the durable master database (migrating `data/tadashi-pc-db.json` + `data/tadashi-pc-agent-store.json` into a single normalized SQLite WAL master database in Gate G1 while preserving legacy JSON vault read compatibility and rolling backups). |
| **ID-003** | **Android Local Replica** | Android maintains an independent encrypted local database (G1 SQLite/Room/SQLCipher layer) and durable mutation outbox so all phone-local features work while the PC is off. |
| **ID-004** | **Single-Authority Replication** | Android creates provisional local records and queues UUID mutations; PC adjudicates canonical `canonicalVersion` and monotonic `serverSeq` on sync. No simultaneous silent multi-master overwrites. |
| **ID-005** | **Timestamp & Timezone Rules** | All protocol timestamps are **ISO-8601 UTC (`...Z`)**; display and scheduling logic carry explicit IANA timezone (`Asia/Kolkata` default). Ordering uses monotonic `serverSeq`, never client wall-clock timestamps alone. |
| **ID-006** | **Namespaced Entity IDs** | Entity IDs follow `<domain>_<ulid_or_uuid>` (e.g. `task_01j...`, `mem_01j...`, `rem_01j...`, `job_01j...`) and device IDs follow `dev_<platform>_<id>` (`dev_pc_...`, `dev_android_...`). |

---

## 2. Network, Security & Secret Isolation Decisions

| Decision ID | Topic | Final Decision |
|---|---|---|
| **SEC-001** | **Loopback Desktop vs Remote Sync Split** | `scripts/static-server.js` (`127.0.0.1:8000`) stays strictly loopback-only with ephemeral `X-Tadashi-Local-Token`. Android sync uses a **separate authenticated Sync Gateway** (`/v1/*` on Tailscale or TLS LAN) with device-bound credentials—never reusing `X-Tadashi-Local-Token` as a mobile credential. |
| **SEC-002** | **Device Pairing & Revocation** | Short-lived QR challenge displayed on PC → confirmed by user on PC → device-bound token stored in Android Keystore (`TadashiSecureStoragePlugin`). Tokens expire and support immediate server-side revocation. No dev HMAC secret fallbacks in production. |
| **SEC-003** | **Secret Non-Replication** | Raw API keys (`GEMINI_API_KEY`, OAuth tokens, passwords, `TADASHI_CONN_*`) never transit in `/v1/sync/*` payloads and are never baked into APKs. |
| **SEC-004** | **PC-Off Gemini Access** | With PC off, Android uses either an independently configured authenticated cloud proxy or explicit user-managed BYOK stored in Android Keystore. If neither is configured, UI clearly reports `Gemini unavailable (PC offline)`. |
| **SEC-005** | **Empty-Master Guard** | An empty/newly wiped PC DB must **never** auto-wipe a non-empty Android replica on sync; instead transition to `recovery_required` for explicit user restore/re-seed. |
| **SEC-006** | **Reminder Single-Notification Owner** | Reminders carry a stable `entityId` plus `notificationOwnerDeviceId` (`dev_android_...` or `dev_pc_...`) so both devices display the reminder while only the designated owner fires the local alarm. |

---

## 3. Shared vs Device-Specific Code Map

| Layer | Shared Across PC & Android | PC-Specific (`feat/pc-agent-m0-p0`) | Android-Specific (`android`) |
|---|---|---|---|
| **Contracts & Schemas** | `docs/CROSS_DEVICE_CONTRACT_V1.md`, `schemas/*.schema.json` | — | — |
| **Domain Registry & Core Logic** | `js/data.js`, `js/db.js`, `js/utils.js`, `js/assistant/memory.js`, `js/assistant/scheduler.js` | `js/assistant/pc-vault.js` (PC disk mirror) | `js/assistant/secure-storage.js`, `js/assistant/android-bridge.js` |
| **UI & Rendering** | `index.html` (shared modals/Arc Reactor), `js/domain-pages.js`, `css/tailwind.css` | `#desktop-app`, Agent Activity PC controls | `#mobile-app`, `#mobile-chat-view`, Capacitor shell (`android/`) |
| **AI & Voice** | `js/assistant/ai-router.js`, `js/lib/ai.js`, `js/lib/voice.js` | Local Ollama (`127.0.0.1:11434`), `/api/ai/gemini-proxy` | Android STT/TTS bridge + authenticated proxy/BYOK |
| **Privileged Execution** | Tool/Job envelopes (`agent-tool-envelope-v1.schema.json`) | `server/src/agent/pc-execution-service.js`, `filesystem-adapter.js` (M2), `browser-adapter.js` (M3), `developer-task-hub.js` (M4) | Native Kotlin `TadashiSecureStoragePlugin.java` + M3 phone tool plugins |
| **Sync & Storage** | Sync protocol v1, `js/assistant/sync-engine.js` | SQLite WAL master DB (G1) + `/v1/*` Sync Gateway | Encrypted Android SQLite/Room + WorkManager sync |
