# TADASHI — Android Branch Audit & Gap Analysis (M0)

**Repository:** `https://github.com/devloperksc-arch/life-assitant-ai`  
**Branch:** `android`  
**Audit Baseline SHA:** `b940bf09b53733d18900f4d5ae9ba93faf316375` (`b940bf0`)  
**Upstream Sync:** Merged `origin/main` (`aa1e54bb74be1d8ccbc79b420a4130f773f48833`) into `android` (`c255156808408ca8da3576cd1c27e56c6e5d4bd6`).

---

## 1. Current Project Structure & Build Pipeline

- **Runtime Model (Current):** Static HTML/Tailwind/Vanilla JS app (`index.html`, `js/`, `css/tailwind.css`, `sw.js`, `manifest.json`) bundled into `dist/` via `scripts/build-vercel.js`, plus optional local Node static server (`scripts/static-server.js` on `:8000`) and Node API/sync backend (`server/src/server.js` on `:3000`) or Vercel serverless entrypoints (`api/*.js`).
- **Build & Test Scripts (`package.json`, `tadashi-lifeos` v5.8.0):**
  - `build:css`: `tailwindcss -i src/input.css -o css/tailwind.css --minify`
  - `build`: `node scripts/build-vercel.js` (assembles `dist/`)
  - `test`: `node scripts/verify-page-loading.js` (requires local server on `127.0.0.1:8000`)
  - Standalone test scripts in `scripts/`: `audit-check.js`, `test-phase2.js`..`test-phase7.js`, `test-mark-lvi-milestone1.js`..`6.js`, `test-pc-vault.js`, `test-connectors.js`, `test-update-engine.js`, `test-vercel-endpoints.js`.
- **Android Conversion Status (Pre-M1):**
  - **No native Android project exists yet** (no `capacitor.config.*`, no `android/` Gradle/Kotlin project, no `.apk` build pipeline).
  - **Local Build Environment:** Node `v24.22.1` and npm `11.19.1` are present. Java JDK, Android SDK, `adb`, `gradle`, and Android Studio are **not installed** on the workstation prior to M1 setup.
  - `manifest.json` and `sw.js` configure a browser PWA, not a native APK.

---

## 2. Verification of Findings Against Current Source

| Component | File | Observed State | Gap / Risk for Android |
|---|---|---|---|
| **Package & Build** | `package.json` | Web/Vercel scripts only (`build:css`, `build`, `test`). No Capacitor dependencies or Android build scripts. | Add Capacitor CLI/core/android + `cap:sync` / `android:build` scripts without breaking `npm run build`. |
| **Manifest / PWA** | `manifest.json` | Web PWA manifest (`start_url: "./index.html"`, `display: "standalone"`). | Keep intact for web/PWA; wrap `dist/` with native `AndroidManifest.xml`, icons, splash, and permissions in Capacitor. |
| **AI Routing** | `server/src/ai/router.js` | Routes OmniRoute and FreeLLMAPI in `free_only` mode (`AI_ROUTING_MODE=free_only`, `AI_PAID_MODELS_BLOCKED=true`). Has free Gemini model names in `freeModelAllowlist`, but dispatches OpenAI-compatible `/chat/completions` payloads only. | Add a configurable native Gemini `ModelProvider` adapter behind authenticated proxy in M2 while preserving OmniRoute/FreeLLMAPI failover. |
| **Client AI Keys** | `js/lib/ai.js` | Stores `tadashi_gemini_key`, `tadashi_openai_key`, `tadashi_claude_key`, `tadashi_openrouter_key` directly in `localStorage`; fetches `/api/config` on local server. | Never bake API keys into APK. Replace `localStorage` credential storage with Android Keystore-backed secure storage adapter (M1 foundation, full proxy in M2). |
| **Backend Database** | `server/src/db/index.js` | Connects to PostgreSQL via `pg` when `DATABASE_URL` is set; otherwise falls back to volatile `MemoryStorage` (`new Map()`). | Do not rely on `MemoryStorage` for persistent PC-authoritative state. M6 requires durable PC storage (SQLite/PostgreSQL/vault migration). |
| **Auth & Tokens** | `server/src/auth/index.js` | `SESSION_SECRET` falls back to `'tadashi_dev_session_secret_change_in_prod'`. Tokens carry `${userId}:${deviceId}:${timestamp}` + HMAC, but `verifyToken` does **not** enforce token expiration (`timestamp` is parsed, never checked). | Enforce non-default `SESSION_SECRET` in production, add token expiry/rotation, and implement QR challenge pairing (M6). |
| **Client Sync Engine** | `js/assistant/sync-engine.js` | Implements IndexedDB outbox (`tadashi_offline_db`) and cursor pull, but stores `tadashi_session_token` in `localStorage` and defaults `DEFAULT_SERVER_URL` to `http://127.0.0.1:3000`. | On Android, `127.0.0.1` resolves to the phone itself, not the PC. Must allow configurable PC LAN/Tailscale URL, Keystore token storage, and PC-authoritative reconciliation. |
| **PC Local DB Vault** | `js/assistant/pc-vault.js` & `scripts/static-server.js` | Mirrors IndexedDB (`tadashi_dedicated_pc_db`) to `/api/local-db` (`data/tadashi-pc-db.json`). | Relative `/api/local-db` calls fail or hit nothing in Capacitor WebView (`https://localhost`) unless routed to the paired PC sync endpoint or native encrypted local DB. |
| **Vercel Sync Proxy** | `api/sync/push.js` | Thin wrapper forwarding `(req, res)` to `server/src/server.js` `requestHandler`. | Shares `MemoryStorage` limitation unless `DATABASE_URL` is configured on Vercel. |

---

## 3. UI & Mobile DOM Gap Analysis (`index.html`, `js/domain-pages.js`)

Inspecting `index.html` (4,104 lines) and `js/domain-pages.js` (4,900 lines) revealed concrete mobile (`<1024px`) gaps:

1. **Duplicate DOM IDs on Domain Render:** `js/domain-pages.js` `_doRenderDomainPage()` writes identical HTML (containing `id="domain-ai-prompt-${domainId}"` and domain-specific element IDs) into **both** `#view-domain-page` (inside hidden `#desktop-app`) and `#mobile-domain-view-content` (inside `#mobile-app`). `document.getElementById(...)` resolves to the hidden desktop DOM node first on mobile!
2. **Dead Controls in `#mobile-app`:**
   - Top-right quick settings gear button (`index.html:1419`) has no `onclick` handler.
   - `"View All 23"` link (`index.html:1668`) has `href="#"` and no `onclick`.
   - `"Resume"`, `"Dial / Open"`, and `"Details"` actions on priority cards (`index.html:1520, 1539, 1555`) have no handlers.
   - `scrollToMobileFlow()` looks for `#mobile-daily-flow-section`, which does not exist in `#mobile-app` (the section only has `data-purpose="daily-flow-timeline"`).
3. **Missing Dedicated Mobile Views:** `#view-tadashi` (text chat/copilot) lives inside `#desktop-app` (`display: none` below `1024px`). `#mobile-app` lacks native-friendly mobile tabs/views for **Chat/Voice**, **Today**, **Tasks**, **Memory**, **Connectors**, **Activity/Approvals**, and **Settings (PC Sync & Secure Storage)**.
4. **Domain Count Label Mismatch:** Desktop `Manage` badge and modal list `23` domains, while `#mobile-app` bottom nav badge displays `22`.
5. **WebView & Network Assumptions:**
   - `index.html` loads external Google Fonts (`fonts.googleapis.com`, `Material Symbols Outlined`); offline APK launch needs graceful font/icon fallback.
   - `SpeechRecognition` / `webkitSpeechRecognition` in `js/lib/voice.js` varies across Android WebViews and requires `RECORD_AUDIO` runtime permission + native fallback in M2.
   - Android 9+ blocks plain `http://` LAN traffic (e.g., `http://192.168.x.x:3000` to the PC server) unless configured via `network_security_config.xml` for private LAN/Tailscale or TLS.

---

## 4. Baseline Test Outcomes (Pre-M1 at `b940bf0`)

- `node scripts/audit-check.js`: **PASS** (`index.html` 258,568 chars, all expected root IDs present, 18 open/18 close script tags, inline scripts syntax OK).
- `node scripts/test-phase4.js`: **PASS** (9/9 tests passed: device registration, token auth, revocation, client outbox, idempotent push, conflict surfacing, pull cursor, legacy migration, sync status).
- `node scripts/test-pc-vault.js`: **PASS** (all checks passed: `clearMockData`, `_mockDataCleared`, restore, `PCVault` API surface).

---

## 5. Non-Destructive Rollout & Backup Strategy

- **Desktop Preservation:** All changes on `android` preserve `#desktop-app` (`>=1024px`), `scripts/launch-tadashi-pc.vbs`, `scripts/static-server.js`, and existing `scripts/test-*.js` regression suites.
- **Database Backup & Migration:** Before any schema change in M1/M4/M6, export PC vault (`data/tadashi-pc-db.json`) and client IndexedDB snapshots. Never let an empty PC response overwrite non-empty Android data without an explicit recovery flow.
- **Rollback:** Incremental commits per milestone (`M0` -> `M1` -> ...) allow clean `git revert` per milestone without affecting `main`.
