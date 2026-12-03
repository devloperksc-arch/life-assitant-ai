# TADASHI — Android Agent Architecture & Sync Contract (M0)

**Principle:** **One Logical Tadashi Identity, PC-Authoritative Sync.**  
The standalone PC application is Tadashi's primary host and authoritative persistent database. The Android application is an independently usable companion with its own encrypted local replica, durable outbox, and permitted mobile tools.

---

## 1. High-Level System Architecture

```text
+-------------------------------------------------------------------+
| Android App (Capacitor Shell + Native Kotlin Plugins)             |
|                                                                   |
|  UI Screens (Adaptive <1024px / Phone-First):                     |
|   Reactor/Today | Voice | Chat | Domains (All 23) | Tasks         |
|   Memory | Connectors | Activity/Approvals | Settings & PC Link   |
|                                                                   |
|  Core Interfaces:                                                 |
|   - ModelProvider (Gemini proxy / cloud fallback / local bridge)  |
|   - ConversationStore & MemoryStore (local encrypted replica)     |
|   - ToolRegistry -> PermissionPolicy -> ActionExecutor -> Verifier|
|   - Connector SDK (Calendar, Health Connect, OAuth PKCE, Opt-in)  |
|   - SecureStorage (Android Keystore-backed; web fallback)         |
|   - SyncTransport (Outbox + Cursor Pull over TLS / LAN / Tailscale|
|   - DeviceCapabilityRegistry (phone-only vs PC-only capabilities) |
+---------------------------------+---------------------------------+
                                  |
         Authenticated HTTPS / LAN / Tailscale Sync API
         (QR challenge pairing, device token, monotonic cursors)
                                  |
+---------------------------------v---------------------------------+
| Standalone PC Host (Authoritative Master)                         |
|   - Tadashi Sync & Auth API (server/src/server.js)                |
|   - Master Persistent DB (SQLite/PostgreSQL + PC Vault backup)    |
|   - PC-Only Tools & Local Ollama / Gateway Router                 |
+-------------------------------------------------------------------+
```

---

## 2. Core Module Boundaries

Every subsystem sits behind an explicit interface so web, Capacitor WebView, and native Kotlin plugins remain decoupled and testable:

1. **`ModelProvider`** (`js/assistant/ai-router.js`, `js/lib/ai.js`, backend `server/src/ai/router.js`):
   - Routes requests to authenticated Gemini proxy or preserved OmniRoute/FreeLLMAPI gateways.
   - Never embeds long-lived API keys inside the APK asset bundle.
2. **`ConversationStore`** (`js/assistant/secure-storage.js` / local DB adapter):
   - Stores multi-turn conversation IDs, messages, summaries, and cancellation states locally.
3. **`MemoryStore`** (`js/assistant/memory.js`, M4 schema):
   - Separates `profile`, `episodic`, `semantic`, `operational`, and `transient` records with provenance, confidence, version, origin device, and tombstones.
4. **`ToolRegistry` / `PermissionPolicy` / `ActionExecutor`** (`js/assistant/tool-registry.js`, M3):
   - Strict pipeline: `intent -> allowed context -> plan -> validate -> permission check -> execute -> verify -> log -> answer`.
   - No arbitrary JS eval, shell execution, or unrestricted Android intents from model text.
5. **`Connector`** (`js/assistant/connectors.js`, M5):
   - Standard contract: `connect()`, `scopes()`, `sync(cursor)`, `disconnect()`, `deleteImportedData()`.
6. **`SyncTransport`** (`js/assistant/sync-engine.js`, `server/src/sync/index.js`, M6):
   - Durable outbox with UUID `opId`, `baseVersion`, `entityType`, `entityId`, `operation` (`create | update | archive | delete`), payload, and tombstone flag.
7. **`DeviceCapabilityRegistry`**:
   - Explicitly classifies capabilities as `android_local`, `pc_only`, or `cloud_capable` so PC-off states report accurate availability instead of silent failure.
8. **`SecureStorage`** (`js/assistant/secure-storage.js`, M1):
   - Uses native Keystore-backed plugin/preferences when running in Capacitor Android; falls back to memory/localStorage only in non-native browser dev mode with clear security status.

---

## 3. One Tadashi — PC-Authoritative Sync Contract (M6 Blueprint)

### 3.1 Connectivity & Pairing
- Android connects to the PC via an authenticated Sync API (`server/src/server.js`), **never** directly to PC database files or raw DB ports.
- **Pairing:** Short-lived QR challenge on PC -> Android scans/enters challenge -> PC confirms device registration -> Android stores device-specific token in Keystore-backed secure storage. Static shared passwords and dev HMAC fallback are disallowed in production.
- **Addressing:** Android `127.0.0.1` refers to the phone. PC endpoint is discovered via user-approved LAN IP (`http(s)://<PC-LAN-IP>:3000`), mDNS, or private Tailscale hostname/IP.
- **Connection States:** `pc_online`, `connecting`, `syncing`, `up_to_date`, `offline`, `conflict`, `auth_expired`.

### 3.2 Protocol & Conflict Policy
- **Write-ahead Local Outbox:** Android commits mutations to its encrypted local DB and durable outbox first, then pushes bounded batches when PC is reachable.
- **Server Reconciliation:** PC validates token/device/scopes, deduplicates by `opId`, enforces `baseVersion` checks, updates the master DB atomically, and returns authoritative versions + monotonic server cursor. Android clears outbox entries **only** after confirmed commit.
- **Pull & Tombstones:** Android pulls changes since its last acknowledged cursor. Deletions propagate as tombstones (`deleted_at`, `version`) so deleted memories/tasks do not resurrect.
- **Conflicts:** Conflicting edits on the same entity never silently overwrite; both versions are surfaced in the Activity/Conflict UI for explicit resolution.
- **Secret Isolation:** Raw OAuth tokens, API keys, passwords, and full third-party messages are **not** replicated across devices.
- **No Replay of Side Effects:** Tool execution receipts sync for visibility, never to re-trigger external side effects. Reminders carry a stable shared ID and designated notification owner.

### 3.3 PC-Off Behavior & Recovery
- With the PC switched off, Android continues local tasks, notes, reminders, cached context/memory, and phone actions. Online Gemini chat works when an independent authenticated AI backend is configured; if proxied solely through the PC, chat reports PC-offline clearly.
- If the PC master database is wiped/lost, Android must **not** auto-wipe its local replica upon receiving an empty dataset; instead, trigger an explicit recovery/re-seed flow.

---

## 4. Non-Destructive Rollout & Database Migration Plan

1. **M1 (Current Foundation):** Wrap `dist/` with Capacitor (`com.tadashi.lifeos`), fix mobile navigation/UI bugs, preserve all 23 domains on mobile, add `SecureStorage` abstraction, add PC endpoint configuration UI (non-`127.0.0.1`), and compile a real debug APK.
2. **M2–M3 (AI, Voice & Tools):** Add Gemini backend adapter + push-to-talk + tool execution verification pipeline.
3. **M4–M5 (Encrypted Local DB & Connectors):** Migrate IndexedDB (`tadashi_dedicated_pc_db`, `tadashi_offline_db`) into encrypted SQLite/Room store with pre-migration JSON export backup, then add Calendar/Health/OAuth connectors.
4. **M6–M8 (PC Sync, WorkManager & Release):** Upgrade PC `MemoryStorage` fallback to durable master DB, implement QR pairing + monotonic cursor sync, WorkManager proactive alerts, and signed release AAB/APK.
