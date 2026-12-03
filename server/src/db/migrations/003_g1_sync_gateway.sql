-- ============================================================
-- TADASHI LifeOS — Gate G1.2 Sync Gateway & QR Pairing Schema
-- Additive Migration — Schema Version: 3
-- ============================================================

ALTER TABLE pairing_challenges ADD COLUMN device_id TEXT;
ALTER TABLE pairing_challenges ADD COLUMN approved_at TEXT;
ALTER TABLE pairing_challenges ADD COLUMN approved_by TEXT;
ALTER TABLE pairing_challenges ADD COLUMN server_fingerprint TEXT;

ALTER TABLE sync_conflicts ADD COLUMN resolved_choice TEXT;
ALTER TABLE sync_conflicts ADD COLUMN resolved_by_device TEXT;

CREATE INDEX IF NOT EXISTS idx_g1_sync_ops_user_entity
  ON sync_operations(user_id, domain, entity_id);

CREATE INDEX IF NOT EXISTS idx_g1_sessions_token_hash
  ON device_sessions(token_hash);

CREATE TABLE IF NOT EXISTS sync_gateway_audit (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  device_id TEXT,
  event_type TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_g1_gw_audit_ts ON sync_gateway_audit(created_at);
