# TADASHI — PC Autonomous Agent Baseline Audit (M0)

**Repository:** `https://github.com/devloperksc-arch/life-assitant-ai`  
**Inspected PC Runtime Baseline (`main`):** `aa1e54bb74be1d8ccbc79b420a4130f773f48833` (`aa1e54b`)  
**Inspected `desktop` Branch:** `382a56f5275283d45ee7f4e080bdeffb083034f3` (`382a56f`)  
**Active Feature Branch:** `feat/pc-agent-m0-p0` (branched cleanly from `main`)  
**Live Personal DB Backup:** `data/backups/tadashi-pc-db.pre-m0.json` (18,893 bytes, copied from `data/tadashi-pc-db.json` prior to any changes)

---

## 1. Installed Standalone PC Runtime vs Git Branches

- **Desktop Shortcut:** `C:\Users\HP\Desktop\TADASHI LifeOS.lnk` (created by `scripts/install-desktop-shortcut.ps1`)
  - **Target:** `wscript.exe "C:\Users\HP\Desktop\tech shi\tadashi complete architet\Tadashi\scripts\launch-tadashi-pc.vbs"`
  - **Working Directory:** `C:\Users\HP\Desktop\tech shi\tadashi complete architet\Tadashi`
- **Launch Flow:** `scripts/launch-tadashi-pc.vbs` polls `http://127.0.0.1:8000/health`; if down, starts `node "scripts\static-server.js"` hidden (window style `0`), waits up to 5s, and opens `msedge.exe --app=http://127.0.0.1:8000/` (falling back to Chrome `--app` or default browser).
- **`main` (`aa1e54b`) vs `desktop` (`382a56f`):**
  - `desktop` is an older Oct 3, 2026 frontend-only branch (missing `js/assistant/*`, `server/`, `scripts/static-server.js`, `pc-vault.js`, `connectors.js`).
  - `main` (`aa1e54b`) IS the actual runtime source powering the installed Windows standalone app.

---

## 2. Existing Modules & Actual Wiring Audit

| Module | Actual Wiring Observed | Gaps / Required Hardening |
|---|---|---|
| **`scripts/static-server.js`** | Serves static files + `/health`, `/api/config`, `/api/local-db`, `/api/connectors/secrets`, `/api/connectors/fetch` on port `8000`. | **P0 CRITICAL:** Bound to `'0.0.0.0'` (exposed on LAN), `/api/config` returned raw `geminiKey` with `Access-Control-Allow-Origin: *`, `/api/local-db` had zero auth/origin checks/backups, and `/api/connectors/fetch` had no auth/origin checks. |
| **`js/assistant/pc-vault.js`** | Mirrors `localStorage` + `DB.getAll()` to IndexedDB (`tadashi_dedicated_pc_db`) and disk (`data/tadashi-pc-db.json`) via `/api/local-db`. | Must send authenticated loopback session header (`X-Tadashi-Local-Token`), never store secrets in snapshots, and rely on atomic rolling server backups. |
| **`js/assistant/connectors.js`** | Defines presets (`gmail`, `google_calendar`, `ics_calendar`, `github_issues`, `notion_todoist_proxy`, `webhook_push`, `custom_rest`, `rss_feed`). Calls `/api/connectors/fetch` and `/api/connectors/secrets`. | Presets are **templates**, not active authenticated accounts. Needs per-connector scope enforcement and authenticated local proxy calls. |
| **`server/src/connectors.js`** | Proxies GET/POST with `TADASHI_CONN_*` env secrets and validates `https:` or loopback `http:`, blocking `169.254.*` / `.internal`. | **P0 SSRF gap:** Did not resolve DNS to block private/loopback/ULA IPs behind public hostnames, and `fetch()` followed HTTP redirects automatically (risking header/token leakage on 3xx). |
| **`js/assistant/tool-registry.js`** | Implements typed tools, risk tiers (`read`, `write`, `external`, `destructive`), approval prompts, idempotency, and audit events in browser JS. | Browser-side enforcement can be bypassed or spoofed by untrusted frontend state; privileged file/browser/dev actions must be enforced in the **trusted PC backend** (M1+). |
| **`server/src/agent/pc-agent.js`** | Provides `SUPPORTED_SCOPES` (`pc.system.read`, `pc.window.read`, `pc.clipboard.read`, `pc.files.stat`, `pc.voice.operate`), pairing, emergency stop, and explicitly rejects arbitrary shell execution. | Only supports read-only stats/metrics today. Separate bounded adapters needed for Filesystem (M2), Chrome/CDP (M3), and Antigravity Task Hub (M4). |
| **`server/src/worker/index.js`** | Background job scheduling, retries, pause/cancel. | Uses an in-process JS `Map` queue — lost on PC restart/reboot. Must move to durable PC store in M1/M6. |
| **`server/src/server.js`** | Backend API on `:3000` (`/ai/chat`, `/sync/*`, `/auth/*`, `/connectors/*`). | Separate from `:8000` static server; needs authenticated desktop-task endpoints in M1 and hardened token/TLS/Tailscale pairing in M6. |

---

## 3. P0 Security Fixes Completed in This Baseline

1. **Loopback Binding:** `scripts/static-server.js` now binds strictly to `127.0.0.1` (`TADASHI_BIND_HOST` defaults to `127.0.0.1` and blocks non-loopback unless explicitly overridden for an audited test).
2. **Zero Key Disclosure:** Removed `geminiKey` exposure from `/api/config` and `/api/env-config`. Added authenticated loopback `POST /api/ai/gemini-proxy` using an ephemeral per-process `X-Tadashi-Local-Token` so `.env` `GEMINI_API_KEY` stays strictly server-side.
3. **Origin, CSRF & Token Gate:** Blocked `Access-Control-Allow-Origin: *`, rejected non-loopback `Origin` and `Sec-Fetch-Site: cross-site` (`403`), and required `X-Tadashi-Local-Token` on `/api/local-db`, `/api/connectors/*`, and `/api/ai/gemini-proxy`.
4. **Local DB Protection:** Enforced 5 MB limit, JSON schema validation (`version`, `updatedAt`, `lifeosDb` object), secret stripping, atomic rolling backups (`data/backups/`), and temp-file atomic rename.
5. **Connector SSRF Hardening:** Added DNS resolution private/reserved IP blocking and disabled automatic HTTP redirects (`redirect: 'manual'`) in `server/src/connectors.js`.
6. **Security Regression Suite:** Added `scripts/test-p0-security.js` covering all P0 gates.
