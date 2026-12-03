// ============================================================
// TADASHI LifeOS — Gate G1.1 One-Time Transactional Migration
// Imports legacy JSON PC vault (data/tadashi-pc-db.json) and
// M1 agent store (data/tadashi-pc-agent-store.json) into SQLite WAL.
// Supports --dry-run (zero writes) and --execute (idempotent).
// ============================================================

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { MasterStore, getDefaultMasterDbPath, redactSecretsDeep } = require('./master-store');

function sha256Text(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').toUpperCase();
}

function summarizeSource(dbJson, agentJson) {
  const domainCounts = {};
  const lifeosDb = (dbJson && dbJson.lifeosDb) || {};
  let totalItems = 0;
  for (const [k, v] of Object.entries(lifeosDb)) {
    if (Array.isArray(v)) {
      domainCounts[k] = v.length;
      totalItems += v.length;
    } else if (v && typeof v === 'object') {
      domainCounts[k] = Object.keys(v).length;
      totalItems += 1;
    } else {
      domainCounts[k] = 1;
      totalItems += 1;
    }
  }
  return {
    domainCounts,
    totalLifeosEntries: totalItems,
    memoriesCount: Array.isArray(dbJson?.memories) ? dbJson.memories.length : 0,
    connectorsCount: Array.isArray(dbJson?.connectors) ? dbJson.connectors.length : 0,
    chatHistoryCount: Array.isArray(dbJson?.chatHistory) ? dbJson.chatHistory.length : 0,
    agentJobsCount: Array.isArray(agentJson?.agent_jobs) ? agentJson.agent_jobs.length : 0,
    agentStepsCount: Array.isArray(agentJson?.agent_steps) ? agentJson.agent_steps.length : 0,
    approvalsCount: Array.isArray(agentJson?.action_approvals) ? agentJson.action_approvals.length : 0,
    auditCount: Array.isArray(agentJson?.tool_audit) ? agentJson.tool_audit.length : 0
  };
}

function migrateLegacyToMaster(options = {}) {
  const rootDir = path.resolve(options.rootDir || path.resolve(__dirname, '..', '..', '..'));
  const legacyDbFile = path.resolve(options.legacyDbFile || path.join(rootDir, 'data', 'tadashi-pc-db.json'));
  const legacyAgentFile = path.resolve(options.legacyAgentFile || path.join(rootDir, 'data', 'tadashi-pc-agent-store.json'));
  const masterDbPath = path.resolve(options.dbPath || getDefaultMasterDbPath());
  const dryRun = Boolean(options.dryRun);

  const hasLegacyDb = fs.existsSync(legacyDbFile);
  const hasLegacyAgent = fs.existsSync(legacyAgentFile);

  const rawDbText = hasLegacyDb ? fs.readFileSync(legacyDbFile, 'utf8') : null;
  const rawAgentText = hasLegacyAgent ? fs.readFileSync(legacyAgentFile, 'utf8') : null;

  const dbJson = rawDbText ? redactSecretsDeep(JSON.parse(rawDbText)) : null;
  const agentJson = rawAgentText ? redactSecretsDeep(JSON.parse(rawAgentText)) : null;

  const dbSha = rawDbText ? sha256Text(rawDbText) : null;
  const agentSha = rawAgentText ? sha256Text(rawAgentText) : null;
  const summary = summarizeSource(dbJson, agentJson);

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      masterDbPath,
      hasLegacyDb,
      hasLegacyAgent,
      dbSha,
      agentSha,
      summary
    };
  }

  const store = options.store || new MasterStore({ dbPath: masterDbPath });
  const ownStore = !options.store;

  try {
    const result = store.runInTransaction(() => {
      const now = new Date().toISOString();
      let importedDb = false;
      let importedAgent = false;

      if (dbJson && dbSha) {
        const alreadyDb = store.db.prepare('SELECT id FROM legacy_snapshots WHERE source_sha256 = ?').get(dbSha);
        if (!alreadyDb) {
          store.saveFullSnapshot(dbJson);
          store.db.prepare(
            'INSERT INTO legacy_snapshots (id, source_file, source_sha256, schema_version, compat_json, imported_at) VALUES (?, ?, ?, ?, ?, ?)'
          ).run(
            `snap_db_${crypto.randomUUID()}`,
            path.basename(legacyDbFile),
            dbSha,
            dbJson.version || 1,
            JSON.stringify({ summary }),
            now
          );
          importedDb = true;
        }
      }

      if (agentJson && agentSha) {
        const alreadyAgent = store.db.prepare('SELECT id FROM legacy_snapshots WHERE source_sha256 = ?').get(agentSha);
        if (!alreadyAgent) {
          for (const j of agentJson.agent_jobs || []) {
            store.db.prepare(`
              INSERT OR IGNORE INTO agent_jobs (
                id, idempotency_key, user_id, device_id, intent, plan_version, status, outcome, error, granted_scopes_json, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
              j.id, j.idempotencyKey, store.defaultUserId, j.deviceId || store.defaultPcDeviceId,
              j.intent, j.planVersion || 1, j.status, j.outcome || null, j.error || null,
              JSON.stringify(j.grantedScopes || []), j.createdAt || now, j.updatedAt || now
            );
          }

          for (const st of agentJson.agent_steps || []) {
            // Find job_id by matching stepIds
            const ownerJob = (agentJson.agent_jobs || []).find(j => Array.isArray(j.stepIds) && j.stepIds.includes(st.id));
            if (!ownerJob) continue;
            store.db.prepare(`
              INSERT OR IGNORE INTO agent_steps (
                id, job_id, step_index, tool_name, args_json, scope, risk_tier, requires_approval, approval_id, status, evidence_json, error, started_at, finished_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
              st.id, ownerJob.id, st.stepIndex || 0, st.toolName, JSON.stringify(st.args || {}),
              st.scope, st.riskTier, st.requiresApproval ? 1 : 0, st.approvalId || null,
              st.status, st.evidence ? JSON.stringify(st.evidence) : null, st.error || null,
              st.startedAt || null, st.finishedAt || null
            );
          }

          for (const ap of agentJson.action_approvals || []) {
            store.db.prepare(`
              INSERT OR IGNORE INTO action_approvals (
                id, job_id, intent, steps_json, status, token_hash, expires_at, created_at, decided_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
              ap.id, ap.jobId, ap.intent, JSON.stringify(ap.steps || []), ap.status,
              ap.tokenHash || '', ap.expiresAt || now, ap.createdAt || now, ap.decidedAt || null
            );
          }

          for (const au of agentJson.tool_audit || []) {
            store.db.prepare(`
              INSERT OR IGNORE INTO tool_audit (id, job_id, tool_name, scope, risk_tier, status, summary, timestamp)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
              au.id, au.jobId || null, au.toolName, au.scope || 'system', au.riskTier || 'read',
              au.status, au.summary || '', au.timestamp || now
            );
          }

          store.db.prepare(
            'INSERT INTO legacy_snapshots (id, source_file, source_sha256, schema_version, compat_json, imported_at) VALUES (?, ?, ?, ?, ?, ?)'
          ).run(
            `snap_agent_${crypto.randomUUID()}`,
            path.basename(legacyAgentFile),
            agentSha,
            agentJson.version || 1,
            JSON.stringify({ jobs: (agentJson.agent_jobs || []).length, audit: (agentJson.tool_audit || []).length }),
            now
          );
          importedAgent = true;
        }
      }

      return { importedDb, importedAgent };
    });

    const postMeta = store.getMetadata();
    const recordCount = store.db.prepare('SELECT COUNT(*) AS c FROM lifeos_records WHERE deleted_at IS NULL').get().c;
    const jobCount = store.db.prepare('SELECT COUNT(*) AS c FROM agent_jobs').get().c;
    const auditCount = store.db.prepare('SELECT COUNT(*) AS c FROM tool_audit').get().c;

    return {
      ok: true,
      dryRun: false,
      masterDbPath,
      dbSha,
      agentSha,
      ...result,
      summary,
      postCounts: { recordCount, jobCount, auditCount },
      metadata: postMeta
    };
  } finally {
    if (ownStore) store.close();
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const res = migrateLegacyToMaster({ dryRun });
  console.log(JSON.stringify(res, null, 2));
}

module.exports = {
  migrateLegacyToMaster,
  summarizeSource
};
