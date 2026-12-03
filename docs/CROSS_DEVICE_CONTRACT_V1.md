# TADASHI — Cross-Device Sync & Agent Protocol Contract V1

**Contract Version:** `1.0.0`  
**Schema Compatibility Header:** `X-Tadashi-Contract: 1`  
**Timestamps:** UTC ISO-8601 (`YYYY-MM-DDTHH:mm:ss.sssZ`) + user profile `timezone` (e.g. `Asia/Kolkata`).

---

## 1. Identity, Scoping & Limits

- **Canonical User ID:** Stable non-PII identifier (e.g. `user_krishna`), identical on PC and Android.
- **Device IDs:** `dev_<platform>_<id>` (max 64 chars, pattern `^dev_[a-z]+_[a-zA-Z0-9_-]{4,48}$`).
- **Entity IDs:** `<domain>_<id>` (max 96 chars, pattern `^[a-z0-9_]+_[a-zA-Z0-9_-]{4,64}$`).
- **Max Request Body Sizes:**
  - `/v1/device/pair/*`: **16 KB**
  - `/v1/sync/push`: **1 MB** per batch (max **100 operations** per batch)
  - `/v1/agent/jobs`: **256 KB**
  - Binary attachments (M6): chunked upload endpoint only, never inline in `/v1/sync/push`.
- **Auth Scopes:**
  - `sync.read` — pull canonical records and cursors
  - `sync.write` — push provisional client mutations
  - `agent.jobs.read` — inspect PC job status and receipts
  - `agent.jobs.submit` — enqueue remote PC jobs (`waiting_for_pc` / `pending_approval`)
  - `device.manage` — inspect or revoke paired devices (PC host or authorized owner)

---

## 2. Canonical Syncable Record & Mutation Envelope

Every syncable record (`schemas/cross-device-sync-v1.schema.json`):

```json
{
  "entityId": "task_01jf0abc123",
  "domain": "tasks",
  "userId": "user_krishna",
  "canonicalVersion": 4,
  "serverSeq": 108,
  "originDeviceId": "dev_android_8f31a2",
  "createdAt": "2026-12-03T10:00:00.000Z",
  "updatedAt": "2026-12-03T10:15:00.000Z",
  "deletedAt": null,
  "privacyClass": "standard",
  "content": { "title": "Complete CN assignment", "status": "pending" }
}
```

- `privacyClass`: `"standard"` | `"sensitive"` | `"local_only"`. Records marked `"local_only"` or containing secrets never leave the originating device.
- **Tombstones:** Deletion sets `deletedAt` (UTC ISO-8601), increments `canonicalVersion` and `serverSeq`, and strips mutable content. Expired tombstones (`> 90 days`) require full cursor reset (`SYNC_CURSOR_EXPIRED`) rather than silently resurrecting records.

Every client mutation pushed to `/v1/sync/push`:

```json
{
  "opId": "550e8400-e29b-41d4-a716-446655440000",
  "deviceId": "dev_android_8f31a2",
  "entityId": "task_01jf0abc123",
  "domain": "tasks",
  "operation": "create|update|delete",
  "baseVersion": 3,
  "payload": { "title": "Example task" },
  "createdAt": "2026-12-03T10:00:00.000Z"
}
```

---

## 3. Sync Gateway Endpoints (`/v1/*`)

| Method & Path | Auth | Purpose |
|---|---|---|
| `GET /v1/health` | Public (minimal) | `{ ok, service, contractVersion: 1, timestamp }` — zero PII or secrets. |
| `POST /v1/device/pair/start` | PC Host / Local | Creates short-lived single-use QR pairing challenge (`expiresInSec <= 180`). |
| `POST /v1/device/pair/confirm` | Pairing Challenge | Exchanges challenge + device metadata for device-bound token (`scopes[]`, `expiresAt`). |
| `GET /v1/device/status` | Bearer Device Token | Returns device registration, scopes, expiry, and revocation status. |
| `POST /v1/sync/push` | Bearer (`sync.write`) | Idempotent batch push (max 100 ops). Returns per-op `applied \| duplicate \| conflict \| rejected` + `canonicalVersion` + `serverSeq`. |
| `GET /v1/sync/pull?cursor=<int>&limit=<int>` | Bearer (`sync.read`) | Ordered monotonic change feed (`limit` 1..200). Returns `{ changes[], nextCursor, hasMore, masterEpoch }`. |
| `GET /v1/sync/conflicts` | Bearer (`sync.read`) | Lists unresolved conflicts with `serverRecord` and `clientPayload` for explicit user resolution. |
| `POST /v1/agent/jobs` | Bearer (`agent.jobs.submit`) | Submits scoped PC job request; high-risk steps require PC-side approval before execution. |
| `GET /v1/agent/jobs/:id` | Bearer (`agent.jobs.read`) | Reads job state, verified steps, and outcome receipts (`never` replays side effects). |

---

## 4. Client Sync State Machine

Exact allowed UI/transport states:
`unpaired` | `pc_offline` | `connecting` | `syncing` | `up_to_date` | `conflict` | `auth_expired` | `retrying` | `recovery_required`

- If `masterEpoch` mismatches or PC reports empty DB (`lastServerSeq == 0`) while Android has committed synced history, Android **must** enter `recovery_required` instead of deleting local data.

---

## 5. Conversation & Agent Tool Envelope (`schemas/agent-tool-envelope-v1.schema.json`)

**Risk Tiers:** `read` | `low_reversible` | `external_share` | `destructive` | `financial_security` | `developer_publish`

**Job States:** `created` | `planned` | `pending_approval` | `queued` | `running` | `verifying` | `succeeded` | `failed` | `cancelled` | `awaiting_user` | `waiting_for_pc`

- Models propose tool envelopes (`toolName`, `arguments`, `idempotencyKey`, `riskTier`); **only the trusted executor** validates schemas, checks `permission_grants`, issues/verifies `approvalId`, runs tools, and returns verified receipts (`verified: true|false`, `resultRef`, `auditId`, `error`).

---

## 6. Standard Error Codes

| HTTP | Code | Meaning |
|---|---|---|
| `400` | `INVALID_CONTRACT_PAYLOAD` | Schema validation failed or malformed ID/op |
| `401` | `AUTH_TOKEN_INVALID_OR_EXPIRED` | Missing, expired, or invalid device token |
| `403` | `DEVICE_REVOKED` | Paired device was revoked by owner |
| `403` | `INSUFFICIENT_SCOPE` | Token lacks required scope (`sync.write`, `agent.jobs.submit`, etc.) |
| `409` | `VERSION_CONFLICT` | `baseVersion < canonicalVersion`; conflict preserved for resolution |
| `409` | `EMERGENCY_STOP_ACTIVE` | PC execution halted by user emergency stop |
| `410` | `SYNC_CURSOR_EXPIRED` | Client cursor older than retention window; full snapshot resync required |
| `413` | `PAYLOAD_TOO_LARGE` | Request exceeded contract size or batch cap |
| `429` | `RATE_LIMIT_EXCEEDED` | Per-device sync or AI quota exceeded |
