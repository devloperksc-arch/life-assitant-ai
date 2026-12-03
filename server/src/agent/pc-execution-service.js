// ============================================================
// TADASHI LifeOS — Trusted PC Execution Service (PC Agent M1)
// Authenticated, schema-validated, scope-enforced tool dispatcher
// with durable JSON store, explicit approval tokens, pause/cancel,
// emergency stop, and post-action verification.
// ============================================================

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const JOB_STATES = [
  'created',
  'planned',
  'pending_approval',
  'queued',
  'running',
  'verifying',
  'succeeded',
  'failed',
  'cancelled',
  'awaiting_user'
];

const DEFAULT_SCOPES = [
  'pc.system.read',
  'pc.files.stat',
  'pc.activity.verify'
];

const APPROVAL_TTL_MS = 10 * 60 * 1000;

class PCExecutionService {
  constructor(options = {}) {
    this.rootDir = path.resolve(options.rootDir || path.resolve(__dirname, '..', '..', '..'));
    this.dataDir = path.resolve(options.dataDir || path.join(this.rootDir, 'data'));
    this.storeFile = path.resolve(options.storeFile || path.join(this.dataDir, 'tadashi-pc-agent-store.json'));
    this.approvedWorkspaceRoot = path.resolve(options.approvedWorkspaceRoot || this.rootDir);
    this.healthNoteDir = path.resolve(options.healthNoteDir || path.join(this.dataDir, 'agent-check'));
    this.store = this._loadStore();
  }

  _defaultStore() {
    return {
      version: 1,
      emergencyStopped: false,
      paused: false,
      permission_grants: {
        scopes: [...DEFAULT_SCOPES],
        approvedRoots: [this.approvedWorkspaceRoot]
      },
      agent_jobs: [],
      agent_steps: [],
      action_approvals: [],
      tool_audit: [],
      browser_sessions: [],
      developer_tasks: [],
      device_outbox: []
    };
  }

  _loadStore() {
    try {
      if (fs.existsSync(this.storeFile)) {
        const parsed = JSON.parse(fs.readFileSync(this.storeFile, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          const base = this._defaultStore();
          return {
            ...base,
            ...parsed,
            permission_grants: {
              ...base.permission_grants,
              ...(parsed.permission_grants || {})
            },
            agent_jobs: Array.isArray(parsed.agent_jobs) ? parsed.agent_jobs : [],
            agent_steps: Array.isArray(parsed.agent_steps) ? parsed.agent_steps : [],
            action_approvals: Array.isArray(parsed.action_approvals) ? parsed.action_approvals : [],
            tool_audit: Array.isArray(parsed.tool_audit) ? parsed.tool_audit : [],
            browser_sessions: Array.isArray(parsed.browser_sessions) ? parsed.browser_sessions : [],
            developer_tasks: Array.isArray(parsed.developer_tasks) ? parsed.developer_tasks : [],
            device_outbox: Array.isArray(parsed.device_outbox) ? parsed.device_outbox : []
          };
        }
      }
    } catch (e) { }
    return this._defaultStore();
  }

  _persist() {
    fs.mkdirSync(path.dirname(this.storeFile), { recursive: true });
    // Cap historical arrays so store stays bounded
    if (this.store.agent_jobs.length > 200) this.store.agent_jobs = this.store.agent_jobs.slice(-200);
    if (this.store.agent_steps.length > 500) this.store.agent_steps = this.store.agent_steps.slice(-500);
    if (this.store.action_approvals.length > 200) this.store.action_approvals = this.store.action_approvals.slice(-200);
    if (this.store.tool_audit.length > 500) this.store.tool_audit = this.store.tool_audit.slice(-500);

    const tmpFile = `${this.storeFile}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(this.store, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, this.storeFile);
  }

  _recordAudit(entry) {
    this.store.tool_audit.push({
      id: `aud_${crypto.randomUUID()}`,
      timestamp: new Date().toISOString(),
      ...entry
    });
  }

  getToolCatalog() {
    return {
      'pc.system.metrics': {
        name: 'pc.system.metrics',
        scope: 'pc.system.read',
        riskTier: 'read',
        requiresApproval: false,
        description: 'Read host OS platform, uptime, CPU count, and memory metrics.',
        validateArgs: (args) => (args && typeof args === 'object' && !Array.isArray(args) ? { ok: true } : { ok: false, error: 'args must be an object' })
      },
      'pc.files.stat': {
        name: 'pc.files.stat',
        scope: 'pc.files.stat',
        riskTier: 'read',
        requiresApproval: false,
        description: 'Inspect file existence and metadata strictly inside approved workspace root.',
        validateArgs: (args) => {
          if (!args || typeof args.filePath !== 'string' || !args.filePath.trim()) {
            return { ok: false, error: 'filePath must be a non-empty string' };
          }
          if (args.filePath.includes('\0')) {
            return { ok: false, error: 'Invalid null byte in filePath' };
          }
          return { ok: true };
        }
      },
      'pc.workspace.write_health_note': {
        name: 'pc.workspace.write_health_note',
        scope: 'pc.activity.verify',
        riskTier: 'write',
        requiresApproval: true,
        description: 'Approval-gated harmless verification write inside data/agent-check/ followed by read-back verification.',
        validateArgs: (args) => {
          if (!args || typeof args.note !== 'string' || !args.note.trim() || args.note.length > 500) {
            return { ok: false, error: 'note must be a string (1..500 chars)' };
          }
          if (args.noteId !== undefined && !/^[a-zA-Z0-9_-]{1,48}$/.test(String(args.noteId))) {
            return { ok: false, error: 'noteId must match [a-zA-Z0-9_-]{1,48}' };
          }
          return { ok: true };
        }
      }
    };
  }

  hasScope(scope) {
    return Array.isArray(this.store.permission_grants.scopes) && this.store.permission_grants.scopes.includes(scope);
  }

  grantScope(scope) {
    if (!DEFAULT_SCOPES.includes(scope)) {
      return { ok: false, error: `Unsupported scope "${scope}".` };
    }
    if (!this.hasScope(scope)) {
      this.store.permission_grants.scopes.push(scope);
    }
    this._recordAudit({ toolName: 'policy.grant_scope', scope, riskTier: 'policy', status: 'succeeded', summary: `Granted scope ${scope}` });
    this._persist();
    return { ok: true, scopes: [...this.store.permission_grants.scopes] };
  }

  revokeScope(scope) {
    this.store.permission_grants.scopes = (this.store.permission_grants.scopes || []).filter(s => s !== scope);
    this._recordAudit({ toolName: 'policy.revoke_scope', scope, riskTier: 'policy', status: 'succeeded', summary: `Revoked scope ${scope}` });
    this._persist();
    return { ok: true, scopes: [...this.store.permission_grants.scopes] };
  }

  emergencyStop(reason = 'User triggered emergency stop') {
    this.store.emergencyStopped = true;
    for (const job of this.store.agent_jobs) {
      if (['created', 'planned', 'pending_approval', 'queued', 'running', 'verifying'].includes(job.status)) {
        job.status = 'cancelled';
        job.outcome = 'cancelled';
        job.error = `Emergency stop: ${reason}`;
        job.updatedAt = new Date().toISOString();
      }
    }
    for (const appr of this.store.action_approvals) {
      if (appr.status === 'pending') {
        appr.status = 'cancelled';
        appr.decidedAt = new Date().toISOString();
      }
    }
    this._recordAudit({ toolName: 'policy.emergency_stop', scope: 'system', riskTier: 'policy', status: 'succeeded', summary: reason });
    this._persist();
    return { ok: true, emergencyStopped: true, reason };
  }

  resumeEmergencyStop() {
    this.store.emergencyStopped = false;
    this._recordAudit({ toolName: 'policy.emergency_resume', scope: 'system', riskTier: 'policy', status: 'succeeded', summary: 'Emergency stop cleared' });
    this._persist();
    return { ok: true, emergencyStopped: false };
  }

  setPaused(paused) {
    this.store.paused = Boolean(paused);
    this._recordAudit({
      toolName: this.store.paused ? 'policy.pause' : 'policy.resume',
      scope: 'system',
      riskTier: 'policy',
      status: 'succeeded',
      summary: this.store.paused ? 'PC execution paused' : 'PC execution resumed'
    });
    this._persist();
    return { ok: true, paused: this.store.paused };
  }

  cancelJob(jobId) {
    const job = this.store.agent_jobs.find(j => j.id === jobId);
    if (!job) return { ok: false, status: 404, error: `Job "${jobId}" not found.` };
    if (['succeeded', 'failed', 'cancelled'].includes(job.status)) {
      return { ok: false, status: 400, error: `Job "${jobId}" is already ${job.status}.` };
    }
    job.cancellationRequested = true;
    job.status = 'cancelled';
    job.outcome = 'cancelled';
    job.error = 'Cancelled by user';
    job.updatedAt = new Date().toISOString();

    for (const appr of this.store.action_approvals) {
      if (appr.jobId === jobId && appr.status === 'pending') {
        appr.status = 'cancelled';
        appr.decidedAt = new Date().toISOString();
      }
    }
    this._recordAudit({ jobId, toolName: 'job.cancel', scope: 'system', riskTier: 'policy', status: 'cancelled', summary: `Cancelled job ${jobId}` });
    this._persist();
    return { ok: true, job };
  }

  async submitJob(input = {}) {
    if (this.store.emergencyStopped) {
      return { ok: false, status: 409, error: 'Emergency stop is active. Resume before starting new jobs.' };
    }

    const intent = String(input.intent || '').trim();
    const stepsInput = Array.isArray(input.steps) ? input.steps : [];
    const idempotencyKey = input.idempotencyKey ? String(input.idempotencyKey).trim() : `idem_${crypto.randomUUID()}`;
    const userId = String(input.userId || 'user_krishna');
    const deviceId = String(input.deviceId || 'dev_pc_primary');

    if (!intent) {
      return { ok: false, status: 400, error: 'Job intent is required.' };
    }
    if (stepsInput.length === 0 || stepsInput.length > 10) {
      return { ok: false, status: 400, error: 'Job must include 1 to 10 typed steps.' };
    }

    // Idempotency check
    const existing = this.store.agent_jobs.find(j => j.idempotencyKey === idempotencyKey && j.status !== 'cancelled');
    if (existing) {
      return { ok: true, duplicate: true, job: existing };
    }

    const catalog = this.getToolCatalog();
    const plannedSteps = [];
    for (let i = 0; i < stepsInput.length; i++) {
      const s = stepsInput[i] || {};
      const toolDef = catalog[s.toolName];
      if (!toolDef) {
        return { ok: false, status: 400, error: `Unknown or disallowed tool "${s.toolName}".` };
      }
      const argsCheck = toolDef.validateArgs(s.args || {});
      if (!argsCheck.ok) {
        return { ok: false, status: 400, error: `Invalid args for ${s.toolName}: ${argsCheck.error}` };
      }
      if (!this.hasScope(toolDef.scope)) {
        return { ok: false, status: 403, error: `Permission denied: scope "${toolDef.scope}" is not granted.` };
      }

      plannedSteps.push({
        id: `step_${crypto.randomUUID()}`,
        stepIndex: i,
        toolName: toolDef.name,
        args: s.args || {},
        scope: toolDef.scope,
        riskTier: toolDef.riskTier,
        // Never honor client-supplied s.isApproved=true flags; backend owns approval state
        requiresApproval: Boolean(toolDef.requiresApproval),
        approvalId: null,
        status: 'planned',
        evidence: null,
        error: null,
        startedAt: null,
        finishedAt: null
      });
    }

    const now = new Date().toISOString();
    const job = {
      id: `job_${crypto.randomUUID()}`,
      idempotencyKey,
      userId,
      deviceId,
      intent,
      planVersion: 1,
      status: 'planned',
      outcome: null,
      error: null,
      cancellationRequested: false,
      grantedScopes: [...this.store.permission_grants.scopes],
      stepIds: plannedSteps.map(s => s.id),
      createdAt: now,
      updatedAt: now
    };

    this.store.agent_jobs.push(job);
    this.store.agent_steps.push(...plannedSteps);

    const approvalSteps = plannedSteps.filter(s => s.requiresApproval);
    if (approvalSteps.length > 0) {
      const approvalId = `appr_${crypto.randomUUID()}`;
      const backendToken = crypto.randomBytes(24).toString('hex');
      const approvalRecord = {
        id: approvalId,
        jobId: job.id,
        intent,
        steps: approvalSteps.map(s => ({ stepId: s.id, toolName: s.toolName, scope: s.scope, args: s.args })),
        status: 'pending',
        tokenHash: crypto.createHash('sha256').update(backendToken).digest('hex'),
        // Token only held server-side until approved
        _internalToken: backendToken,
        expiresAt: new Date(Date.now() + APPROVAL_TTL_MS).toISOString(),
        createdAt: now,
        decidedAt: null
      };
      for (const s of approvalSteps) s.approvalId = approvalId;
      this.store.action_approvals.push(approvalRecord);
      job.status = 'pending_approval';
      job.outcome = 'awaiting_user';
      job.updatedAt = now;
      this._recordAudit({
        jobId: job.id,
        toolName: 'job.pending_approval',
        scope: approvalSteps.map(s => s.scope).join(','),
        riskTier: 'write',
        status: 'awaiting_user',
        summary: `Awaiting approval (${approvalId}) for ${approvalSteps.map(s => s.toolName).join(', ')}`
      });
      this._persist();
      return { ok: true, duplicate: false, job, pendingApproval: this._publicApproval(approvalRecord) };
    }

    this._persist();
    return this._executeJob(job.id);
  }

  _publicApproval(appr) {
    return {
      id: appr.id,
      jobId: appr.jobId,
      intent: appr.intent,
      steps: appr.steps,
      status: appr.status,
      expiresAt: appr.expiresAt,
      createdAt: appr.createdAt,
      decidedAt: appr.decidedAt
    };
  }

  async resolveApproval(approvalId, decision) {
    const appr = this.store.action_approvals.find(a => a.id === approvalId);
    if (!appr) return { ok: false, status: 404, error: `Approval "${approvalId}" not found.` };
    if (appr.status !== 'pending') {
      return { ok: false, status: 400, error: `Approval "${approvalId}" is already ${appr.status}.` };
    }
    if (new Date(appr.expiresAt).getTime() < Date.now()) {
      appr.status = 'expired';
      appr.decidedAt = new Date().toISOString();
      const job = this.store.agent_jobs.find(j => j.id === appr.jobId);
      if (job) {
        job.status = 'failed';
        job.outcome = 'failed';
        job.error = 'Approval expired before user decision.';
        job.updatedAt = appr.decidedAt;
      }
      this._persist();
      return { ok: false, status: 410, error: 'Approval expired.' };
    }

    const job = this.store.agent_jobs.find(j => j.id === appr.jobId);
    if (!job) return { ok: false, status: 404, error: 'Associated job not found.' };

    if (decision === 'reject') {
      appr.status = 'rejected';
      appr.decidedAt = new Date().toISOString();
      job.status = 'cancelled';
      job.outcome = 'cancelled';
      job.error = 'Rejected by user.';
      job.updatedAt = appr.decidedAt;
      this._recordAudit({
        jobId: job.id,
        toolName: 'approval.reject',
        scope: 'system',
        riskTier: 'policy',
        status: 'cancelled',
        summary: `Rejected approval ${approvalId}`
      });
      this._persist();
      return { ok: true, job, approval: this._publicApproval(appr) };
    }

    if (decision !== 'approve') {
      return { ok: false, status: 400, error: 'Decision must be "approve" or "reject".' };
    }

    appr.status = 'approved';
    appr.decidedAt = new Date().toISOString();
    this._recordAudit({
      jobId: job.id,
      toolName: 'approval.approve',
      scope: 'system',
      riskTier: 'policy',
      status: 'succeeded',
      summary: `Approved ${approvalId}`
    });
    this._persist();

    return this._executeJob(job.id, appr._internalToken);
  }

  async _executeJob(jobId, approvalToken = null) {
    const job = this.store.agent_jobs.find(j => j.id === jobId);
    if (!job) return { ok: false, status: 404, error: 'Job not found.' };

    if (this.store.emergencyStopped || this.store.paused || job.cancellationRequested) {
      job.status = job.cancellationRequested || this.store.emergencyStopped ? 'cancelled' : 'queued';
      job.outcome = job.status === 'cancelled' ? 'cancelled' : 'awaiting_user';
      job.error = this.store.emergencyStopped ? 'Emergency stop active' : (this.store.paused ? 'Execution paused' : 'Cancelled');
      job.updatedAt = new Date().toISOString();
      this._persist();
      return { ok: false, status: 409, error: job.error, job };
    }

    job.status = 'queued';
    job.updatedAt = new Date().toISOString();
    this._persist();

    job.status = 'running';
    job.updatedAt = new Date().toISOString();

    const steps = this.store.agent_steps.filter(s => job.stepIds.includes(s.id)).sort((a, b) => a.stepIndex - b.stepIndex);
    const catalog = this.getToolCatalog();

    for (const step of steps) {
      // Check runtime boundaries before EVERY step
      if (this.store.emergencyStopped || job.cancellationRequested) {
        step.status = 'cancelled';
        step.error = 'Aborted at step boundary due to stop/cancel.';
        job.status = 'cancelled';
        job.outcome = 'cancelled';
        job.error = step.error;
        job.updatedAt = new Date().toISOString();
        this._persist();
        return { ok: false, status: 409, error: step.error, job };
      }

      if (this.store.paused) {
        job.status = 'queued';
        job.error = 'Paused before step ' + step.toolName;
        job.updatedAt = new Date().toISOString();
        this._persist();
        return { ok: false, status: 409, error: job.error, job };
      }

      if (!this.hasScope(step.scope)) {
        step.status = 'failed';
        step.error = `Scope "${step.scope}" was revoked before execution.`;
        job.status = 'failed';
        job.outcome = 'failed';
        job.error = step.error;
        job.updatedAt = new Date().toISOString();
        this._recordAudit({ jobId: job.id, toolName: step.toolName, scope: step.scope, riskTier: step.riskTier, status: 'failed', summary: step.error });
        this._persist();
        return { ok: false, status: 403, error: step.error, job };
      }

      if (step.requiresApproval) {
        const appr = this.store.action_approvals.find(a => a.id === step.approvalId);
        const tokenValid = appr && appr.status === 'approved' && approvalToken &&
          crypto.createHash('sha256').update(approvalToken).digest('hex') === appr.tokenHash;
        if (!tokenValid) {
          step.status = 'failed';
          step.error = 'Backend approval token verification failed.';
          job.status = 'failed';
          job.outcome = 'failed';
          job.error = step.error;
          job.updatedAt = new Date().toISOString();
          this._persist();
          return { ok: false, status: 403, error: step.error, job };
        }
      }

      step.status = 'running';
      step.startedAt = new Date().toISOString();

      try {
        const execOutcome = await this._runToolStep(catalog[step.toolName], step.args, job.id);
        job.status = 'verifying';
        if (!execOutcome.verified) {
          throw new Error(execOutcome.error || 'Post-action verification failed.');
        }
        step.status = 'succeeded';
        step.evidence = execOutcome.evidence;
        step.finishedAt = new Date().toISOString();
        this._recordAudit({
          jobId: job.id,
          toolName: step.toolName,
          scope: step.scope,
          riskTier: step.riskTier,
          status: 'succeeded',
          summary: execOutcome.summary || `${step.toolName} verified`
        });
      } catch (err) {
        step.status = 'failed';
        step.error = err.message;
        step.finishedAt = new Date().toISOString();
        job.status = 'failed';
        job.outcome = 'failed';
        job.error = err.message;
        job.updatedAt = new Date().toISOString();
        this._recordAudit({
          jobId: job.id,
          toolName: step.toolName,
          scope: step.scope,
          riskTier: step.riskTier,
          status: 'failed',
          summary: err.message
        });
        this._persist();
        return { ok: false, status: 500, error: err.message, job };
      }
    }

    job.status = 'succeeded';
    job.outcome = 'verified_done';
    job.updatedAt = new Date().toISOString();
    this._persist();
    return {
      ok: true,
      job,
      steps
    };
  }

  async _runToolStep(toolDef, args, jobId) {
    if (toolDef.name === 'pc.system.metrics') {
      const evidence = {
        hostname: os.hostname(),
        platform: os.platform(),
        arch: os.arch(),
        cpus: os.cpus().length,
        totalMemMb: Math.round(os.totalmem() / (1024 * 1024)),
        freeMemMb: Math.round(os.freemem() / (1024 * 1024)),
        uptimeSec: Math.round(os.uptime())
      };
      return {
        verified: Boolean(evidence.hostname && evidence.totalMemMb > 0),
        evidence,
        summary: `Host ${evidence.hostname} (${evidence.freeMemMb}/${evidence.totalMemMb} MB free)`
      };
    }

    if (toolDef.name === 'pc.files.stat') {
      const rootCanonical = fs.realpathSync(this.approvedWorkspaceRoot);
      const targetResolved = path.resolve(rootCanonical, args.filePath);
      const rel = path.relative(rootCanonical, targetResolved);
      if (rel.startsWith('..') || path.isAbsolute(rel)) {
        return { verified: false, error: `Path "${args.filePath}" escapes approved workspace root.` };
      }
      if (!fs.existsSync(targetResolved)) {
        return {
          verified: true,
          evidence: { exists: false, filePath: args.filePath },
          summary: `Verified non-existent path inside workspace: ${args.filePath}`
        };
      }
      const realTarget = fs.realpathSync(targetResolved);
      const realRel = path.relative(rootCanonical, realTarget);
      if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
        return { verified: false, error: `Symlink/junction escape detected for "${args.filePath}".` };
      }
      const st = fs.statSync(realTarget);
      return {
        verified: true,
        evidence: { exists: true, filePath: args.filePath, sizeBytes: st.size, isDirectory: st.isDirectory(), mtime: st.mtime.toISOString() },
        summary: `Stat ${args.filePath} (${st.size} bytes)`
      };
    }

    if (toolDef.name === 'pc.workspace.write_health_note') {
      fs.mkdirSync(this.healthNoteDir, { recursive: true });
      const noteId = args.noteId ? String(args.noteId) : `check_${Date.now()}`;
      const notePath = path.join(this.healthNoteDir, `${noteId}.json`);
      const payload = {
        noteId,
        jobId,
        note: args.note,
        verifiedAt: new Date().toISOString()
      };
      const tmp = `${notePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
      fs.renameSync(tmp, notePath);

      // Post-action verification: read back and verify JSON integrity
      const readBack = JSON.parse(fs.readFileSync(notePath, 'utf8'));
      const verified = readBack && readBack.noteId === noteId && readBack.note === args.note;
      return {
        verified,
        evidence: { filePath: path.relative(this.rootDir, notePath), bytes: fs.statSync(notePath).size, noteId },
        summary: `Wrote & verified ${path.relative(this.rootDir, notePath)}`
      };
    }

    return { verified: false, error: `No executor registered for ${toolDef.name}` };
  }

  getActivitySnapshot() {
    const jobs = [...this.store.agent_jobs].reverse().slice(0, 40).map(job => ({
      ...job,
      steps: this.store.agent_steps.filter(s => job.stepIds.includes(s.id)).sort((a, b) => a.stepIndex - b.stepIndex)
    }));
    const pendingApprovals = this.store.action_approvals
      .filter(a => a.status === 'pending')
      .map(a => this._publicApproval(a));
    const recentAudit = [...this.store.tool_audit].reverse().slice(0, 50);

    return {
      ok: true,
      emergencyStopped: this.store.emergencyStopped,
      paused: this.store.paused,
      grants: this.store.permission_grants,
      tools: Object.values(this.getToolCatalog()).map(({ name, scope, riskTier, requiresApproval, description }) => ({
        name, scope, riskTier, requiresApproval, description
      })),
      pendingApprovals,
      jobs,
      recentAudit
    };
  }
}

module.exports = {
  PCExecutionService,
  JOB_STATES,
  DEFAULT_SCOPES
};
