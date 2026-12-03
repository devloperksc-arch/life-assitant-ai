-- ============================================================
-- TADASHI LifeOS — Gate G1 Durable PC Master Schema (SQLite WAL)
-- Schema Version: 2
-- ============================================================

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_metadata (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  auth_subject TEXT UNIQUE,
  email TEXT DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  profile_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  platform TEXT NOT NULL,
  scopes_json TEXT NOT NULL DEFAULT '[]',
  capability_json TEXT NOT NULL DEFAULT '{}',
  last_seen_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_g1_devices_user ON devices(user_id);

CREATE TABLE IF NOT EXISTS device_sessions (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  scopes_json TEXT NOT NULL DEFAULT '[]',
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  last_used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_g1_sessions_device ON device_sessions(device_id, revoked_at);

CREATE TABLE IF NOT EXISTS pairing_challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_hash TEXT NOT NULL UNIQUE,
  device_name TEXT,
  platform TEXT,
  requested_scopes_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending',
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS permission_grants (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT,
  scope TEXT NOT NULL,
  resource_json TEXT NOT NULL DEFAULT '{}',
  granted_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_g1_grants_user_device ON permission_grants(user_id, device_id);

CREATE TABLE IF NOT EXISTS lifeos_records (
  entity_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'item', -- 'item' | 'root' | 'scalar'
  sort_index INTEGER NOT NULL DEFAULT 0,
  content_json TEXT,
  canonical_version INTEGER NOT NULL DEFAULT 1,
  server_seq INTEGER NOT NULL,
  origin_device_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  privacy_class TEXT NOT NULL DEFAULT 'standard',
  PRIMARY KEY (user_id, domain, entity_id)
);
CREATE INDEX IF NOT EXISTS idx_g1_records_seq ON lifeos_records(user_id, server_seq);
CREATE INDEX IF NOT EXISTS idx_g1_records_domain ON lifeos_records(user_id, domain, deleted_at);

CREATE TABLE IF NOT EXISTS sync_operations (
  op_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  operation TEXT NOT NULL,
  base_version INTEGER NOT NULL,
  status TEXT NOT NULL,
  canonical_version INTEGER,
  server_seq INTEGER,
  result_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_g1_sync_ops_user ON sync_operations(user_id, created_at);

CREATE TABLE IF NOT EXISTS change_log (
  server_seq INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entity_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  operation TEXT NOT NULL,
  canonical_version INTEGER NOT NULL,
  origin_device_id TEXT NOT NULL,
  deleted_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_g1_changelog_user_seq ON change_log(user_id, server_seq);

CREATE TABLE IF NOT EXISTS sync_cursors (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  last_seq INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, device_id)
);

CREATE TABLE IF NOT EXISTS sync_conflicts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  op_id TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  server_version INTEGER NOT NULL,
  client_base_version INTEGER NOT NULL,
  server_payload_json TEXT NOT NULL DEFAULT '{}',
  client_payload_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open',
  resolution_json TEXT,
  created_at TEXT NOT NULL,
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_g1_conflicts_user ON sync_conflicts(user_id, status);

CREATE TABLE IF NOT EXISTS agent_jobs (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  intent TEXT NOT NULL,
  plan_version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL,
  outcome TEXT,
  error TEXT,
  granted_scopes_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_steps (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES agent_jobs(id) ON DELETE CASCADE,
  step_index INTEGER NOT NULL,
  tool_name TEXT NOT NULL,
  args_json TEXT NOT NULL DEFAULT '{}',
  scope TEXT NOT NULL,
  risk_tier TEXT NOT NULL,
  requires_approval INTEGER NOT NULL DEFAULT 0,
  approval_id TEXT,
  status TEXT NOT NULL,
  evidence_json TEXT,
  error TEXT,
  started_at TEXT,
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_g1_steps_job ON agent_steps(job_id, step_index);

CREATE TABLE IF NOT EXISTS action_approvals (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES agent_jobs(id) ON DELETE CASCADE,
  intent TEXT NOT NULL,
  steps_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  decided_at TEXT
);

CREATE TABLE IF NOT EXISTS tool_audit (
  id TEXT PRIMARY KEY,
  job_id TEXT,
  tool_name TEXT NOT NULL,
  scope TEXT NOT NULL,
  risk_tier TEXT NOT NULL,
  status TEXT NOT NULL,
  summary TEXT,
  timestamp TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_g1_audit_ts ON tool_audit(timestamp);

CREATE TABLE IF NOT EXISTS legacy_snapshots (
  id TEXT PRIMARY KEY,
  source_file TEXT NOT NULL,
  source_sha256 TEXT NOT NULL UNIQUE,
  schema_version INTEGER NOT NULL,
  compat_json TEXT NOT NULL DEFAULT '{}',
  imported_at TEXT NOT NULL
);
