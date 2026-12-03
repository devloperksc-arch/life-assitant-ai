# TADASHI — PC Autonomous Agent Tool Contracts (M0)

All privileged PC tools are defined by strict JSON schemas on the **trusted PC backend** and registered with the model-neutral `ToolRegistry`. Model responses are untrusted proposals and never directly execute shell commands, arbitrary JavaScript, or unrestricted filesystem/browser actions.

---

## 1. Request & Job Lifecycle Contract

```text
created -> planned -> pending_approval? -> queued -> running -> verifying -> succeeded | failed | cancelled | awaiting_user
```

Every tracked job persists:
- `jobId` (UUID), `idempotencyKey` (UUID), `originDeviceId`, `userId`
- `intent` (user prompt), `planVersion`, `grantedScopes[]`
- `steps[]` (`stepIndex`, `toolName`, `args`, `riskTier`, `status`, `startedAt`, `finishedAt`, `evidence`, `error`)
- `cancellationRequested` (boolean), `timeoutMs`, `outcome` (`verified_done` | `unverified` | `failed` | `cancelled` | `awaiting_user`)

---

## 2. Capability A — Chrome / Browser Automation Adapter (M3)

Default runtime uses an isolated **Tadashi-controlled Chrome/Playwright profile** (never silently attaching to the user's everyday personal Chrome profile).

| Tool Name | Scope | Default Approval | Verified Outcome Requirement |
|---|---|---|---|
| `browser.open` | `pc.browser.navigate` | Allowlisted domains only | Confirms target URL origin & tab ID |
| `browser.list_tabs` | `pc.browser.read` | Auto in active session | Returns tab IDs, titles, origins |
| `browser.navigate` | `pc.browser.navigate` | Allowlisted domains only | Verifies resolved URL & HTTP/load status |
| `browser.read_page` | `pc.browser.read` | Allowlisted domains only | Returns bounded sanitized text; flags CAPTCHA/login gates as `awaiting_user` |
| `browser.search` | `pc.browser.read` | Allowlisted search engines | Returns verified result URLs & titles |
| `browser.click` | `pc.browser.navigate` | Allowlisted domains only | Verifies selector match & post-click state |
| `browser.type` | `pc.browser.navigate` | Auto for search/filter; **ask** for sensitive fields | Confirms target input value |
| `browser.select` | `pc.browser.navigate` | Allowlisted domains only | Confirms selected option |
| `browser.download` | `pc.browser.read` | Approved download dir only; **ask** before executables | Returns verified disk path, byte size, MIME |
| `browser.screenshot` | `pc.browser.read` | Allowlisted domains only | Returns redacted artifact path |
| `browser.wait_for` | `pc.browser.read` | Allowlisted domains only | Timeout-bounded selector/network wait |
| `browser.close_tab` | `pc.browser.navigate` | Active Tadashi session | Confirms tab closed |
| `browser.submit_external` | `pc.browser.submit` | **ALWAYS ASK** (destination + exact content) | Blocked until explicit approval token |

---

## 3. Capability B — Scoped Local Filesystem Adapter (M2)

Restricted strictly to explicit user-granted root directories (e.g., `Documents/Tadashi-Workspace` or chosen project folders). Rejects traversal (`..`), symlinks/junction escapes, secrets (`.env`, `.ssh`, keystores), browser profiles, and Windows/system directories.

| Tool Name | Scope | Default Approval | Safety Guarantees |
|---|---|---|---|
| `files.list` | `pc.files.read` | Auto inside approved roots | Bounded depth & entry count |
| `files.search` | `pc.files.read` | Auto inside approved roots | Glob/name match, bounded results |
| `files.read_text` | `pc.files.read` | Auto inside approved roots | Size cap, UTF-8 check, no secret files |
| `files.read_metadata` | `pc.files.read` | Auto inside approved roots | Size, mtime, type, canonical path |
| `files.write_draft` | `pc.files.write` | Auto inside designated Tadashi workspace | Atomic temp-file write + backup |
| `files.create` | `pc.files.write` | Auto in Tadashi workspace; **ask** in general roots | Fails if target already exists unless approved |
| `files.copy` | `pc.files.write` | **Ask** on overwrite or cross-root | Verifies destination checksum/size |
| `files.move` | `pc.files.write` | **Ask** for bulk moves or outside workspace | Atomic move + source/dest verification |
| `files.rename` | `pc.files.write` | **Ask** outside workspace | Same-parent canonical check |
| `files.mkdir` | `pc.files.write` | Auto inside approved roots | Canonical root verification |
| `files.trash` | `pc.files.destructive` | **ALWAYS ASK** | Moves to Recycle Bin / trash, never permanent delete |
| `files.restore` | `pc.files.write` | **Ask** on overwrite | Restores from trash/backup |

---

## 4. Capability C — Antigravity Developer Task Hub (M4)

Supports two truthful execution modes (`manual_handoff` always available; `supported_programmatic_run` conditional on permitted CLI/SDK credentials and terms — never GUI keystroke simulation or private IDE API reverse-engineering):

| Tool Name | Scope | Mode Support | Behavior |
|---|---|---|---|
| `dev.create_task` | `pc.dev.task.create` | Both | Writes structured spec to `docs/tadashi-tasks/<task-id>.md` with repo, branch, criteria |
| `dev.list_tasks` | `pc.dev.task.create` | Both | Lists tracked developer tasks and statuses |
| `dev.get_status` | `pc.dev.task.create` | Both | Reads git status/commits/test artifacts or supported runner state |
| `dev.cancel_task` | `pc.dev.task.execute` | Both | Cancels tracked run or marks handoff cancelled |
| `dev.read_diff` | `pc.dev.task.create` | Both | Returns bounded `git diff --stat` / patch for review |
| `dev.run_approved_tests` | `pc.dev.task.execute` | Both | Runs allowlisted project test script in isolated repo/worktree |
| `dev.prepare_review` | `pc.dev.task.create` | Both | Summarizes changed files, diff, and test output before merge/push |
| `dev.open_ide` | `pc.dev.task.create` | `manual_handoff` | Opens approved project/task spec in Antigravity IDE for user start/review |

Git `commit`, `merge`, `push`, and deployment actions always require explicit per-action approval scopes.
