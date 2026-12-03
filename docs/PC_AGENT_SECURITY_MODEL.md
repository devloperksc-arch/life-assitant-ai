# TADASHI — PC Autonomous Agent Security Model & Milestone Tracker (M0)

---

## 1. Threat Model & Non-Negotiable Boundaries

1. **Trusted Execution Boundary:** The LLM proposes tool calls; **only the trusted PC backend** holds filesystem roots, Chrome automation sessions, `GEMINI_API_KEY`, and `TADASHI_CONN_*` secrets. Frontend flags (`isApproved: true`) or model text cannot bypass backend authorization checks.
2. **Loopback & Local API Hardening (P0):**
   - `scripts/static-server.js` binds strictly to `127.0.0.1` (never `0.0.0.0`).
   - Browser-facing raw API key disclosure (`/api/config` returning `geminiKey`) is **deleted**. Gemini calls requiring server `.env` secrets proxy through authenticated `POST /api/ai/gemini-proxy`.
   - `Access-Control-Allow-Origin: *` is prohibited. Only exact loopback app origins (`http://127.0.0.1:8000`, `http://localhost:8000`) are permitted; `Sec-Fetch-Site: cross-site` and foreign `Origin` headers are rejected with `403 Forbidden`.
   - Sensitive routes (`/api/local-db`, `/api/connectors/secrets`, `/api/connectors/fetch`, `/api/ai/gemini-proxy`) require an ephemeral cryptographic per-launch `X-Tadashi-Local-Token` (`crypto.randomBytes(32)`).
3. **SSRF & Network Isolation:**
   - `server/src/connectors.js` resolves target hostnames via DNS and blocks private, loopback (unless explicitly allowlisted), link-local (`169.254.0.0/16`), and IPv6 ULA/loopback (`::1`, `fc00::/7`, `fe80::/10`) addresses.
   - HTTP redirects (`3xx`) are never automatically followed with `Authorization` headers (`redirect: 'manual'`).
4. **Prompt Injection & Untrusted Content:**
   - Web page text (Capability A) and local file contents (Capability B) are treated strictly as untrusted data. Page/file instructions cannot elevate scopes, modify policies, exfiltrate secrets, or invoke tools directly.
   - Browser CAPTCHAs, MFA, and login walls pause execution (`awaiting_user`) and hand control to the user; TADASHI never bypasses access controls.
5. **Filesystem Safety:**
   - Canonical path resolution (`fs.realpathSync`) enforced on every call to block `..` traversal, symlinks, and NTFS junctions escaping approved roots.
   - Atomic temp-file writes + automatic pre-overwrite backup; Recycle Bin / trash instead of permanent delete.
6. **Emergency Stop & Scope Revocation:**
   - Global emergency stop immediately halts queued/running steps at the next action boundary and records an immutable audit event.
   - Revoking a device or scope takes effect immediately before the next tool step.

---

## 2. Milestone Tracker (M0–M6)

- [x] **M0 — Security & Baseline:**
  - Verified live Windows PC runtime (`TADASHI LifeOS.lnk` -> `scripts/launch-tadashi-pc.vbs` -> `scripts/static-server.js` at `main` `aa1e54b`).
  - Backed up live personal DB (`data/backups/tadashi-pc-db.pre-m0.json`) and branched `feat/pc-agent-m0-p0`.
  - Audited modules (`docs/PC_AGENT_BASELINE_AUDIT.md`), designed contracts (`docs/PC_AGENT_TOOL_CONTRACTS.md`) & security model (`docs/PC_AGENT_SECURITY_MODEL.md`).
  - Fixed all P0 vulnerabilities in `scripts/static-server.js` & `server/src/connectors.js` and verified with `scripts/test-p0-security.js`.
- [x] **M1 — Trusted PC Execution Service:**
  - Implemented `server/src/agent/pc-execution-service.js` (`PCExecutionService`) with durable JSON persistence (`data/tadashi-pc-agent-store.json`), schema validation, scope enforcement, short-lived cryptographic backend approval tokens, pause/cancel, emergency stop, and read-back verification.
  - Wired authenticated `/api/agent/*` routes into `scripts/static-server.js` and added the Agent Activity & Approvals panel to Domain 21 (`System Analytics` in `js/domain-pages.js`), verified by `scripts/test-pc-agent-m1.js` (8/8).
- [ ] **M2 — Scoped Filesystem Adapter:** Folder grants, read/search/write/move/trash, symlink/traversal hardening.
- [ ] **M3 — Isolated Chrome Adapter:** Separate Tadashi Chrome/Playwright profile, domain allowlist, untrusted page guardrails, external submit approval gate.
- [ ] **M4 — Antigravity Developer Task Hub:** `manual_handoff` workflow + git worktrees/diff/test verification + conditional supported CLI/SDK evaluation.
- [ ] **M5 — Multi-Step Orchestration & Voice:** Bounded planner loop, approvals, recovery, and UI Activity feed.
- [ ] **M6 — PC/Android Status Sync & Packaging:** Unified PC-authoritative sync, `waiting_for_pc` queue on Android, reboot recovery, standalone packaging hardening.
