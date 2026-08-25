// SQLite-backed persistence for projects, conversations, messages, and the
// per-project set of open file tabs. The on-disk project folder under
// .od/projects/<id>/ is still the single owner of the user's actual files
// (HTML artifacts, sketches, uploads); this database tracks the metadata
// that used to live in localStorage.

import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { migrateCritique } from './critique/persistence.js';
import { migrateMediaTasks } from './media-tasks.js';
import type { AuditEvent, AuditEventDraft, SafeAuditMetadata } from './ai/shared/audit/audit-event.js';

export type SqliteDb = Database.Database;
type DbRow = Record<string, any>;
type JsonObject = Record<string, unknown>;

let dbInstance: SqliteDb | null = null;
let dbFile: string | null = null;

export function getDb(): SqliteDb {
  if (!dbInstance) throw new Error('Database not initialized');
  return dbInstance;
}

function row(value: unknown): DbRow | null {
  return value && typeof value === 'object' ? value as DbRow : null;
}

function rows(value: unknown[]): DbRow[] {
  return value.map((item) => row(item) ?? {});
}

export function openDatabase(projectRoot: string, { dataDir }: { dataDir?: string } = {}): SqliteDb {
  const dir = dataDir ? path.resolve(dataDir) : path.join(projectRoot, '.od');
  const file = path.join(dir, 'app.sqlite');
  if (dbInstance && dbFile === file) return dbInstance;
  if (dbInstance) closeDatabase();
  fs.mkdirSync(dir, { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  initSearchIndex(db);
  const rate = getAppConfig(db, 'points_per_cny');
  const currency = getAppConfig(db, 'currency');
  console.log(`[config] points_per_cny=${rate} currency=${currency}`);
  dbInstance = db;
  dbFile = file;
  return db;
}

export function closeDatabase() {
  if (!dbInstance) return;
  dbInstance.close();
  dbInstance = null;
  dbFile = null;
}

function migrate(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      skill_id TEXT,
      design_system_id TEXT,
      pending_prompt TEXT,
      metadata_json TEXT,
      deleted_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_projects_user
      ON projects(user_id, updated_at DESC);

    CREATE INDEX IF NOT EXISTS idx_projects_deleted
      ON projects(user_id, deleted_at DESC);

    CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      source_project_id TEXT,
      files_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_templates_user
      ON templates(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_conv_project
      ON conversations(project_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      agent_id TEXT,
      agent_name TEXT,
      events_json TEXT,
      attachments_json TEXT,
      produced_files_json TEXT,
      started_at INTEGER,
      ended_at INTEGER,
      position INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_messages_conv
      ON messages(conversation_id, position);

    CREATE TABLE IF NOT EXISTS preview_comments (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      conversation_id TEXT NOT NULL,
      file_path TEXT NOT NULL,
      element_id TEXT NOT NULL,
      selector TEXT NOT NULL,
      label TEXT NOT NULL,
      text TEXT NOT NULL,
      position_json TEXT NOT NULL,
      html_hint TEXT NOT NULL,
      note TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE(project_id, conversation_id, file_path, element_id),
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_preview_comments_conversation
      ON preview_comments(project_id, conversation_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS tabs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      position INTEGER NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_tabs_project
      ON tabs(project_id, position);

    CREATE TABLE IF NOT EXISTS deployments (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      provider_id TEXT NOT NULL,
      url TEXT NOT NULL,
      deployment_id TEXT,
      deployment_count INTEGER NOT NULL DEFAULT 1,
      target TEXT NOT NULL DEFAULT 'preview',
      status TEXT NOT NULL DEFAULT 'ready',
      status_message TEXT,
      reachable_at INTEGER,
      provider_metadata_json TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE(project_id, file_name, provider_id),
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_deployments_project
      ON deployments(project_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS routines (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      prompt TEXT NOT NULL,
      schedule_kind TEXT NOT NULL,
      schedule_value TEXT NOT NULL,
      schedule_json TEXT,
      project_mode TEXT NOT NULL,
      project_id TEXT,
      skill_id TEXT,
      agent_id TEXT,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_routines_user
      ON routines(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS routine_runs (
      id TEXT PRIMARY KEY,
      routine_id TEXT NOT NULL,
      trigger TEXT NOT NULL,
      status TEXT NOT NULL,
      project_id TEXT NOT NULL,
      conversation_id TEXT NOT NULL,
      agent_run_id TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      completed_at INTEGER,
      summary TEXT,
      error TEXT,
      FOREIGN KEY(routine_id) REFERENCES routines(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_routine_runs_routine
      ON routine_runs(routine_id, started_at DESC);

    CREATE TABLE IF NOT EXISTS tutorials (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      video_url TEXT NOT NULL,
      thumbnail_url TEXT,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      category TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tutorials_category ON tutorials(category);
    CREATE INDEX IF NOT EXISTS idx_tutorials_sort ON tutorials(sort_order ASC);
    CREATE INDEX IF NOT EXISTS idx_tutorials_published ON tutorials(is_published);

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT,
      avatar_url TEXT,
      invite_code TEXT UNIQUE,
      points_balance INTEGER NOT NULL DEFAULT 0,
      email_verified INTEGER NOT NULL DEFAULT 0,
      is_admin INTEGER NOT NULL DEFAULT 0,
      verification_token TEXT,
      verification_token_expires_at INTEGER,
      reset_token TEXT,
      reset_token_expires_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_verification_token ON users(verification_token);
    CREATE INDEX IF NOT EXISTS idx_users_reset_token ON users(reset_token);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      last_used_at INTEGER NOT NULL,
      user_agent TEXT,
      ip_address TEXT,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS point_transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      amount INTEGER NOT NULL,
      balance_after INTEGER NOT NULL,
      description TEXT,
      metadata_json TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_point_tx_user ON point_transactions(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS recharge_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      qr_code_url TEXT,
      paid_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_recharge_orders_user ON recharge_orders(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_recharge_orders_status ON recharge_orders(status);

    CREATE TABLE IF NOT EXISTS card_keys (
      id TEXT PRIMARY KEY,
      card_key TEXT NOT NULL UNIQUE,
      points INTEGER NOT NULL,
      used_by TEXT,
      used_at INTEGER,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(used_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_card_keys_key ON card_keys(card_key);

    CREATE TABLE IF NOT EXISTS payment_config (
      id TEXT PRIMARY KEY,
      alipay_app_id TEXT,
      alipay_private_key TEXT,
      alipay_public_key TEXT,
      alipay_enabled INTEGER NOT NULL DEFAULT 0,
      wechat_mch_id TEXT,
      wechat_api_key TEXT,
      wechat_app_id TEXT,
      wechat_enabled INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_config (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL DEFAULT 'openai',
      base_url TEXT,
      api_key TEXT,
      model TEXT NOT NULL DEFAULT 'qwen-plus',
      cost_per_call INTEGER NOT NULL DEFAULT 1,
      enabled INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_skills (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      icon TEXT,
      category TEXT,
      tags_json TEXT NOT NULL DEFAULT '[]',
      prompts_json TEXT NOT NULL DEFAULT '{}',
      parameters_json TEXT NOT NULL DEFAULT '[]',
      ui_config_json TEXT NOT NULL DEFAULT '{}',
      is_published INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_user_skills_user ON user_skills(user_id, created_at DESC);
  `);
  // Forward-compatible column add for databases created before metadata_json.
  // SQLite has no IF NOT EXISTS for ALTER, so we check pragma_table_info.
  const projectCols = db.prepare(`PRAGMA table_info(projects)`).all() as DbRow[];
  if (!projectCols.some((c: DbRow) => c.name === 'user_id')) {
    db.exec(`ALTER TABLE projects ADD COLUMN user_id TEXT NOT NULL DEFAULT ''`);
  }
  if (!projectCols.some((c: DbRow) => c.name === 'metadata_json')) {
    db.exec(`ALTER TABLE projects ADD COLUMN metadata_json TEXT`);
  }

  const templateCols = db.prepare(`PRAGMA table_info(templates)`).all() as DbRow[];
  if (!templateCols.some((c: DbRow) => c.name === 'user_id')) {
    db.exec(`ALTER TABLE templates ADD COLUMN user_id TEXT NOT NULL DEFAULT ''`);
  }

  const routineCols = db.prepare(`PRAGMA table_info(routines)`).all() as DbRow[];
  if (!routineCols.some((c: DbRow) => c.name === 'user_id')) {
    db.exec(`ALTER TABLE routines ADD COLUMN user_id TEXT NOT NULL DEFAULT ''`);
  }
  // schedule_json holds the full RoutineSchedule object (kind discriminator
  // plus kind-specific fields like time/timezone/weekday). The legacy
  // schedule_kind/schedule_value columns are kept populated for query
  // convenience and as a fallback when reading rows written before this
  // column existed.
  if (routineCols.length > 0 && !routineCols.some((c: DbRow) => c.name === 'schedule_json')) {
    db.exec(`ALTER TABLE routines ADD COLUMN schedule_json TEXT`);
  }

  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as DbRow[];
  if (!userCols.some((c: DbRow) => c.name === 'is_admin')) {
    db.exec(`ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0`);
  }
  if (!userCols.some((c: DbRow) => c.name === 'verification_token_expires_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN verification_token_expires_at INTEGER`);
  }
  addReferralTables(db);
  const messageCols = db.prepare(`PRAGMA table_info(messages)`).all() as DbRow[];
  if (!messageCols.some((c: DbRow) => c.name === 'agent_id')) {
    db.exec(`ALTER TABLE messages ADD COLUMN agent_id TEXT`);
  }
  if (!messageCols.some((c: DbRow) => c.name === 'agent_name')) {
    db.exec(`ALTER TABLE messages ADD COLUMN agent_name TEXT`);
  }
  if (!messageCols.some((c: DbRow) => c.name === 'run_id')) {
    db.exec(`ALTER TABLE messages ADD COLUMN run_id TEXT`);
  }
  if (!messageCols.some((c: DbRow) => c.name === 'run_status')) {
    db.exec(`ALTER TABLE messages ADD COLUMN run_status TEXT`);
  }
  if (!messageCols.some((c: DbRow) => c.name === 'last_run_event_id')) {
    db.exec(`ALTER TABLE messages ADD COLUMN last_run_event_id TEXT`);
  }
  if (!messageCols.some((c: DbRow) => c.name === 'comment_attachments_json')) {
    db.exec(`ALTER TABLE messages ADD COLUMN comment_attachments_json TEXT`);
  }

  const previewCommentCols = db.prepare(`PRAGMA table_info(preview_comments)`).all() as DbRow[];
  if (!previewCommentCols.some((c: DbRow) => c.name === 'selection_kind')) {
    db.exec(`ALTER TABLE preview_comments ADD COLUMN selection_kind TEXT`);
  }
  if (!previewCommentCols.some((c: DbRow) => c.name === 'member_count')) {
    db.exec(`ALTER TABLE preview_comments ADD COLUMN member_count INTEGER`);
  }
  if (!previewCommentCols.some((c: DbRow) => c.name === 'pod_members_json')) {
    db.exec(`ALTER TABLE preview_comments ADD COLUMN pod_members_json TEXT`);
  }
  const deploymentCols = db.prepare(`PRAGMA table_info(deployments)`).all() as DbRow[];
  if (!deploymentCols.some((c: DbRow) => c.name === 'status')) {
    db.exec(`ALTER TABLE deployments ADD COLUMN status TEXT NOT NULL DEFAULT 'ready'`);
  }
  if (!deploymentCols.some((c: DbRow) => c.name === 'status_message')) {
    db.exec(`ALTER TABLE deployments ADD COLUMN status_message TEXT`);
  }
  if (!deploymentCols.some((c: DbRow) => c.name === 'reachable_at')) {
    db.exec(`ALTER TABLE deployments ADD COLUMN reachable_at INTEGER`);
  }
  if (!deploymentCols.some((c: DbRow) => c.name === 'provider_metadata_json')) {
    db.exec(`ALTER TABLE deployments ADD COLUMN provider_metadata_json TEXT`);
  }
  migrateCritique(db);
  migrateMediaTasks(db);
  addRechargeOrderColumnsV8(db);
  addPointPackagesAndAppConfig(db);
  addNotificationQueueTable(db);
  addNotificationsTable(db);
  addArtifactVersionsTable(db);
  addArtifactCommentsTable(db);
  addArtifactRatingsTable(db);
  addSharedLinksTable(db);
  addUsageTables(db);
  addExportJobsTable(db);
  addBackupTables(db);
  addUserSkillsTable(db);
  addProjectMetaTables(db);
  addReviewTables(db);
  addArtifactBranchesTable(db);
  addAuditLogTable(db);
  addAgentRunTables(db);
  addShowcaseSubmissionsTable(db);
  addUserPetPreferencesTable(db);
  migrateTestimonials(db);
  seedTestimonials(db);
}

// Agent runtime audit is deliberately separate from admin_audit_log and
// usage_logs. It stores lifecycle metadata only: never prompts, model output,
// credentials, or arbitrary request configuration.
function addAgentRunTables(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS agent_runs (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      ticket_id TEXT NOT NULL,
      trace_id TEXT NOT NULL,
      status TEXT NOT NULL,
      rejection_scope TEXT,
      cancel_requested INTEGER NOT NULL DEFAULT 0,
      persistence_started INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      completed_at INTEGER,
      UNIQUE(agent_id, project_id, action, ticket_id)
    );
    CREATE INDEX IF NOT EXISTS idx_agent_runs_owner
      ON agent_runs(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_agent_runs_project
      ON agent_runs(project_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS agent_run_events (
      run_id TEXT NOT NULL,
      sequence INTEGER NOT NULL,
      workflow_sequence INTEGER,
      timestamp INTEGER NOT NULL,
      stage TEXT NOT NULL,
      kind TEXT NOT NULL,
      category TEXT,
      event_name TEXT,
      decision TEXT,
      trace_id TEXT,
      span_id TEXT,
      parent_span_id TEXT,
      metadata_json TEXT,
      duration_ms INTEGER,
      input_tokens INTEGER,
      output_tokens INTEGER,
      cached_tokens INTEGER,
      cost_points REAL,
      PRIMARY KEY(run_id, sequence),
      FOREIGN KEY(run_id) REFERENCES agent_runs(id) ON DELETE CASCADE
    );
  `);
  upgradeAgentRunAuditSchema(db);
}

export function upgradeAgentRunAuditSchema(db: SqliteDb): void {
  const runColumns = new Set((db.prepare(`PRAGMA table_info(agent_runs)`).all() as DbRow[]).map((column) => String(column.name)));
  if (!runColumns.has('rejection_scope')) db.exec(`ALTER TABLE agent_runs ADD COLUMN rejection_scope TEXT`);

  const eventColumns = new Set((db.prepare(`PRAGMA table_info(agent_run_events)`).all() as DbRow[]).map((column) => String(column.name)));
  const additions: Array<[string, string]> = [
    ['workflow_sequence', 'INTEGER'],
    ['category', 'TEXT'],
    ['event_name', 'TEXT'],
    ['decision', 'TEXT'],
    ['trace_id', 'TEXT'],
    ['span_id', 'TEXT'],
    ['parent_span_id', 'TEXT'],
    ['metadata_json', 'TEXT'],
    ['duration_ms', 'INTEGER'],
    ['input_tokens', 'INTEGER'],
    ['output_tokens', 'INTEGER'],
    ['cached_tokens', 'INTEGER'],
    ['cost_points', 'REAL'],
  ];
  for (const [name, type] of additions) {
    if (!eventColumns.has(name)) db.exec(`ALTER TABLE agent_run_events ADD COLUMN ${name} ${type}`);
  }
  db.prepare(`UPDATE agent_run_events
    SET workflow_sequence = sequence
    WHERE workflow_sequence IS NULL AND category IS NULL`).run();
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_run_events_workflow_sequence
      ON agent_run_events(run_id, workflow_sequence)
      WHERE workflow_sequence IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_agent_runs_active_user
      ON agent_runs(user_id, agent_id, action, status);
    CREATE INDEX IF NOT EXISTS idx_agent_runs_active_project
      ON agent_runs(project_id, agent_id, action, status);
  `);
}

export type AgentRunStatus = 'created' | 'running' | 'completed' | 'failed' | 'cancelled' | 'interrupted';
export type AgentRunRejectionScope = 'user' | 'project' | 'input';
export type AgentRunRow = {
  id: string;
  agentId: string;
  projectId: string;
  userId: string;
  action: string;
  ticketId: string;
  traceId: string;
  status: AgentRunStatus;
  rejectionScope: AgentRunRejectionScope | null;
  cancelRequested: boolean;
  persistenceStarted: boolean;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
};

export type AgentRunEventRow = {
  runId: string;
  sequence: number;
  overallSequence?: number;
  timestamp: number;
  stage: string;
  kind: string;
};
export type AgentRunAuditEventRow = AuditEvent;

function normalizeAgentRun(row: DbRow): AgentRunRow {
  return {
    id: String(row.id), agentId: String(row.agent_id), projectId: String(row.project_id), userId: String(row.user_id),
    action: String(row.action), ticketId: String(row.ticket_id), traceId: String(row.trace_id), status: row.status as AgentRunStatus,
    rejectionScope: row.rejection_scope === 'user' || row.rejection_scope === 'project' || row.rejection_scope === 'input'
      ? row.rejection_scope
      : null,
    cancelRequested: Boolean(row.cancel_requested), persistenceStarted: Boolean(row.persistence_started),
    createdAt: Number(row.created_at), updatedAt: Number(row.updated_at), completedAt: row.completed_at == null ? null : Number(row.completed_at),
  };
}

export function createOrGetAgentRun(
  db: SqliteDb,
  input: Omit<AgentRunRow, 'status' | 'rejectionScope' | 'cancelRequested' | 'persistenceStarted' | 'updatedAt' | 'completedAt'>,
): { run: AgentRunRow; created: boolean; rejection: AgentRunRejectionScope | null } {
  const transaction = db.transaction(() => {
    const existing = db.prepare(`SELECT * FROM agent_runs WHERE agent_id = ? AND project_id = ? AND action = ? AND ticket_id = ?`)
      .get(input.agentId, input.projectId, input.action, input.ticketId) as DbRow | undefined;
    if (existing) {
      const run = normalizeAgentRun(existing);
      return { run, created: false, rejection: run.rejectionScope };
    }
    const userConflict = db.prepare(`SELECT id FROM agent_runs
      WHERE user_id = ? AND agent_id = 'ppt' AND action = 'generate' AND status IN ('created', 'running')
      LIMIT 1`).get(input.userId) as DbRow | undefined;
    const projectConflict = userConflict ? undefined : db.prepare(`SELECT id FROM agent_runs
      WHERE project_id = ? AND agent_id = 'ppt' AND action = 'generate' AND status IN ('created', 'running')
      LIMIT 1`).get(input.projectId) as DbRow | undefined;
    const rejection: 'user' | 'project' | null = userConflict ? 'user' : projectConflict ? 'project' : null;
    const status: AgentRunStatus = rejection ? 'failed' : 'created';
    db.prepare(`INSERT INTO agent_runs
      (id, agent_id, project_id, user_id, action, ticket_id, trace_id, status, rejection_scope, created_at, updated_at, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      input.id, input.agentId, input.projectId, input.userId, input.action, input.ticketId, input.traceId,
      status, rejection, input.createdAt, input.createdAt, rejection ? input.createdAt : null,
    );
    if (rejection) {
      insertAgentRunAuditEvent(db, {
        runId: input.id,
        category: 'boundary',
        eventName: 'boundary.limit.rejected',
        decision: 'rejected',
        traceId: input.traceId,
        spanId: `sp_${randomUUID().replace(/-/g, '').slice(0, 16)}`,
        timestamp: input.createdAt,
        metadata: {
          reason: rejection === 'user' ? 'active_user_run' : 'active_project_run',
          projectScope: 'project',
        },
      });
    }
    return { run: getAgentRun(db, input.id)!, created: true, rejection };
  });
  return transaction.immediate();
}

export function createOrGetRejectedAgentRun(
  db: SqliteDb,
  input: Omit<AgentRunRow, 'status' | 'rejectionScope' | 'cancelRequested' | 'persistenceStarted' | 'updatedAt' | 'completedAt'>,
): { run: AgentRunRow; created: boolean; rejection: AgentRunRejectionScope | null } {
  return db.transaction(() => {
    const existing = db.prepare(`SELECT * FROM agent_runs
      WHERE agent_id = ? AND project_id = ? AND action = ? AND ticket_id = ?`)
      .get(input.agentId, input.projectId, input.action, input.ticketId) as DbRow | undefined;
    if (existing) {
      const run = normalizeAgentRun(existing);
      return { run, created: false, rejection: run.rejectionScope };
    }
    db.prepare(`INSERT INTO agent_runs
      (id, agent_id, project_id, user_id, action, ticket_id, trace_id, status, rejection_scope, created_at, updated_at, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'failed', 'input', ?, ?, ?)`).run(
      input.id, input.agentId, input.projectId, input.userId, input.action, input.ticketId,
      input.traceId, input.createdAt, input.createdAt, input.createdAt,
    );
    return { run: getAgentRun(db, input.id)!, created: true, rejection: 'input' as const };
  }).immediate();
}

export function getAgentRun(db: SqliteDb, runId: string): AgentRunRow | null {
  const value = db.prepare(`SELECT * FROM agent_runs WHERE id = ?`).get(runId) as DbRow | undefined;
  return value ? normalizeAgentRun(value) : null;
}

export function getAgentRunByTicket(db: SqliteDb, input: { agentId: string; projectId: string; action: string; ticketId: string }): AgentRunRow | null {
  const value = db.prepare(`SELECT * FROM agent_runs WHERE agent_id = ? AND project_id = ? AND action = ? AND ticket_id = ?`).get(
    input.agentId, input.projectId, input.action, input.ticketId,
  ) as DbRow | undefined;
  return value ? normalizeAgentRun(value) : null;
}

export function listAgentRunEvents(db: SqliteDb, runId: string): AgentRunEventRow[] {
  return (db.prepare(`SELECT run_id, sequence, workflow_sequence, timestamp, stage, kind
    FROM agent_run_events
    WHERE run_id = ? AND workflow_sequence IS NOT NULL
    ORDER BY workflow_sequence ASC`).all(runId) as DbRow[])
    .map((event) => ({
      runId: String(event.run_id),
      sequence: Number(event.workflow_sequence),
      overallSequence: Number(event.sequence),
      timestamp: Number(event.timestamp),
      stage: String(event.stage),
      kind: String(event.kind),
    }));
}

export function appendAgentRunEvent(db: SqliteDb, input: AgentRunEventRow & { status: AgentRunStatus }): boolean {
  const transaction = db.transaction(() => {
    const current = getAgentRun(db, input.runId);
    if (!current || isAgentRunTerminal(current.status)) return false;
    const next = db.prepare(`SELECT COALESCE(MAX(workflow_sequence), 0) + 1 AS sequence FROM agent_run_events WHERE run_id = ?`).get(input.runId) as DbRow;
    if (Number(next.sequence) !== input.sequence) throw new Error('Agent run workflow event sequence conflict');
    db.prepare(`INSERT INTO agent_run_events
      (run_id, sequence, workflow_sequence, timestamp, stage, kind)
      VALUES (?, ?, ?, ?, ?, ?)`).run(
      input.runId, nextAgentRunEventSequence(db, input.runId), input.sequence, input.timestamp, input.stage, input.kind,
    );
    const terminal = isAgentRunTerminal(input.status);
    db.prepare(`UPDATE agent_runs SET status = ?, updated_at = ?, completed_at = ? WHERE id = ?`).run(input.status, input.timestamp, terminal ? input.timestamp : null, input.runId);
    return true;
  });
  return transaction.immediate();
}

export function appendAgentRunAuditEvent(
  db: SqliteDb,
  input: AuditEventDraft & { metadata: SafeAuditMetadata },
): AgentRunAuditEventRow {
  return db.transaction(() => insertAgentRunAuditEvent(db, input)).immediate();
}

export function listAgentRunAuditEvents(db: SqliteDb, runId: string): AgentRunAuditEventRow[] {
  return (db.prepare(`SELECT * FROM agent_run_events
    WHERE run_id = ? AND category IS NOT NULL
    ORDER BY sequence ASC`).all(runId) as DbRow[]).map(normalizeAgentRunAuditEvent);
}

function insertAgentRunAuditEvent(
  db: SqliteDb,
  input: AuditEventDraft & { metadata: SafeAuditMetadata },
): AgentRunAuditEventRow {
  if (!getAgentRun(db, input.runId)) throw new Error('Agent run not found');
  const sequence = nextAgentRunEventSequence(db, input.runId);
  db.prepare(`INSERT INTO agent_run_events
    (run_id, sequence, workflow_sequence, timestamp, stage, kind, category, event_name, decision,
     trace_id, span_id, parent_span_id, metadata_json, duration_ms, input_tokens, output_tokens, cached_tokens, cost_points)
    VALUES (?, ?, NULL, ?, 'audit', 'audit', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    input.runId, sequence, input.timestamp, input.category, input.eventName, input.decision,
    input.traceId, input.spanId, input.parentSpanId ?? null, JSON.stringify(input.metadata),
    input.durationMs ?? null, input.inputTokens ?? null, input.outputTokens ?? null,
    input.cachedTokens ?? null, input.costPoints ?? null,
  );
  return { ...input, sequence };
}

function normalizeAgentRunAuditEvent(row: DbRow): AgentRunAuditEventRow {
  return {
    runId: String(row.run_id),
    sequence: Number(row.sequence),
    category: row.category as AgentRunAuditEventRow['category'],
    eventName: String(row.event_name),
    decision: row.decision as AgentRunAuditEventRow['decision'],
    traceId: String(row.trace_id),
    spanId: String(row.span_id),
    ...(row.parent_span_id == null ? {} : { parentSpanId: String(row.parent_span_id) }),
    timestamp: Number(row.timestamp),
    metadata: JSON.parse(String(row.metadata_json ?? '{}')) as SafeAuditMetadata,
    ...(row.duration_ms == null ? {} : { durationMs: Number(row.duration_ms) }),
    ...(row.input_tokens == null ? {} : { inputTokens: Number(row.input_tokens) }),
    ...(row.output_tokens == null ? {} : { outputTokens: Number(row.output_tokens) }),
    ...(row.cached_tokens == null ? {} : { cachedTokens: Number(row.cached_tokens) }),
    ...(row.cost_points == null ? {} : { costPoints: Number(row.cost_points) }),
  };
}

function nextAgentRunEventSequence(db: SqliteDb, runId: string): number {
  return Number((db.prepare(`SELECT COALESCE(MAX(sequence), 0) + 1 AS sequence
    FROM agent_run_events WHERE run_id = ?`).get(runId) as DbRow).sequence);
}

export function requestAgentRunCancel(db: SqliteDb, runId: string, now: number): AgentRunRow | null {
  db.prepare(`UPDATE agent_runs SET cancel_requested = 1, updated_at = ? WHERE id = ? AND persistence_started = 0 AND status NOT IN ('completed', 'failed', 'cancelled', 'interrupted')`).run(now, runId);
  return getAgentRun(db, runId);
}

export function beginAgentRunPersistence(db: SqliteDb, runId: string, now: number): boolean {
  const result = db.prepare(`UPDATE agent_runs SET persistence_started = 1, updated_at = ? WHERE id = ? AND cancel_requested = 0 AND status NOT IN ('completed', 'failed', 'cancelled', 'interrupted')`).run(now, runId);
  return result.changes === 1;
}

export function reconcileIncompleteAgentRuns(db: SqliteDb, now: number): number {
  const incomplete = db.prepare(`SELECT id FROM agent_runs WHERE status IN ('created', 'running')`).all() as DbRow[];
  let count = 0;
  for (const run of incomplete) {
    const id = String(run.id);
    const sequence = Number((db.prepare(`SELECT COALESCE(MAX(workflow_sequence), 0) + 1 AS sequence FROM agent_run_events WHERE run_id = ?`).get(id) as DbRow).sequence);
    if (appendAgentRunEvent(db, { runId: id, sequence, timestamp: now, stage: 'interrupted', kind: 'interrupted', status: 'interrupted' })) count += 1;
  }
  return count;
}

export const AGENT_RUN_RETENTION_DAYS = 90;

export function deleteTerminalAgentRunsBefore(db: SqliteDb, cutoff: number): { runs: number; events: number } {
  return db.transaction(() => {
    const events = db.prepare(`DELETE FROM agent_run_events WHERE run_id IN (
      SELECT id FROM agent_runs
      WHERE status IN ('completed', 'failed', 'cancelled', 'interrupted')
        AND completed_at IS NOT NULL AND completed_at < ?
    )`).run(cutoff).changes;
    const runs = db.prepare(`DELETE FROM agent_runs
      WHERE status IN ('completed', 'failed', 'cancelled', 'interrupted')
        AND completed_at IS NOT NULL AND completed_at < ?`).run(cutoff).changes;
    return { runs, events };
  }).immediate();
}

function isAgentRunTerminal(status: AgentRunStatus): boolean {
  return status === 'completed' || status === 'failed' || status === 'cancelled' || status === 'interrupted';
}

function addReferralTables(db: SqliteDb): void {
  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as DbRow[];
  if (!userCols.some((c: DbRow) => c.name === 'invite_code')) {
    db.exec(`ALTER TABLE users ADD COLUMN invite_code TEXT`);
  }
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_invite_code
      ON users(invite_code)
      WHERE invite_code IS NOT NULL;

    CREATE TABLE IF NOT EXISTS user_referrals (
      id TEXT PRIMARY KEY,
      inviter_user_id TEXT NOT NULL,
      invitee_user_id TEXT NOT NULL,
      invite_code TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      UNIQUE(invitee_user_id),
      FOREIGN KEY(inviter_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(invitee_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_user_referrals_inviter
      ON user_referrals(inviter_user_id, created_at DESC);
  `);

  const missing = db.prepare(
    `SELECT id FROM users WHERE invite_code IS NULL OR invite_code = ''`,
  ).all() as DbRow[];
  const update = db.prepare(`UPDATE users SET invite_code = ?, updated_at = ? WHERE id = ?`);
  const now = Date.now();
  for (const user of missing) {
    update.run(generateUniqueInviteCode(db), now, user.id);
  }
}

// ---------- recharge_orders columns (v8) ----------

function addRechargeOrderColumnsV8(db: SqliteDb): void {
  const addCol = (sql: string) => {
    try { db.exec(sql); } catch (e: unknown) {
      if (!(e instanceof Error) || !/duplicate column/i.test(e.message)) throw e;
    }
  };
  addCol(`ALTER TABLE recharge_orders ADD COLUMN points INTEGER NOT NULL DEFAULT 0`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN bonus_points INTEGER NOT NULL DEFAULT 0`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN price_cny INTEGER NOT NULL DEFAULT 0`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN exchange_rate INTEGER NOT NULL DEFAULT 100`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN currency TEXT NOT NULL DEFAULT 'CNY'`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN alipay_trade_no TEXT`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN replayed_at INTEGER`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN replay_notes TEXT`);
  addCol(`ALTER TABLE recharge_orders ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0`);
  db.prepare(`UPDATE recharge_orders SET updated_at = created_at WHERE updated_at = 0`).run();
}

// ---------- point_packages + app_config (v8) ----------

export interface PointPackage {
  id: string;
  points: number;
  bonus_points: number;
  price_cny: number;
  enabled: number;
  sort_order: number;
  created_at: number;
}

export interface AppConfigRow {
  key: string;
  value: string;
  updated_at: number;
}

function addPointPackagesAndAppConfig(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS point_packages (
      id            TEXT PRIMARY KEY,
      points        INTEGER NOT NULL,
      bonus_points  INTEGER NOT NULL DEFAULT 0,
      price_cny     INTEGER NOT NULL,
      enabled       INTEGER NOT NULL DEFAULT 1,
      sort_order    INTEGER NOT NULL DEFAULT 0,
      created_at    INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_config (
      key        TEXT PRIMARY KEY,
      value      TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skill_usage (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL,
      skill_id    TEXT NOT NULL,
      project_id  TEXT,
      used_at     INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_skill_usage_user
      ON skill_usage(user_id, used_at DESC);

    CREATE TABLE IF NOT EXISTS skill_favorites (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL,
      skill_id    TEXT NOT NULL,
      created_at  INTEGER NOT NULL,
      UNIQUE(user_id, skill_id)
    );

    CREATE INDEX IF NOT EXISTS idx_skill_favorites_user
      ON skill_favorites(user_id);

    CREATE TABLE IF NOT EXISTS ds_usage (
      id              TEXT PRIMARY KEY,
      user_id         TEXT NOT NULL,
      design_system_id TEXT NOT NULL,
      project_id      TEXT,
      used_at         INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ds_usage_user
      ON ds_usage(user_id, used_at DESC);

    CREATE TABLE IF NOT EXISTS ds_favorites (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL,
      ds_id       TEXT NOT NULL,
      created_at  INTEGER NOT NULL,
      UNIQUE(user_id, ds_id)
    );

    CREATE INDEX IF NOT EXISTS idx_ds_favorites_user
      ON ds_favorites(user_id);
  `);
  const now = Date.now();
  const seed: Array<[string, number, number, number, number]> = [
    ['pkg_100points', 100, 0, 1000, 10],
    ['pkg_500points', 500, 0, 5000, 20],
    ['pkg_1000points', 10000, 0, 100000, 30],
  ];
  const insPkg = db.prepare(
    `INSERT INTO point_packages(id, points, bonus_points, price_cny, enabled, sort_order, created_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       points = excluded.points,
       bonus_points = excluded.bonus_points,
       price_cny = excluded.price_cny,
       enabled = 1,
       sort_order = excluded.sort_order`,
  );
  for (const [id, points, bonus, price, sort] of seed) {
    insPkg.run(id, points, bonus, price, sort, now);
  }
  db.prepare(`
    UPDATE point_packages
       SET enabled = 0
     WHERE id IN ('pkg_100yuan', 'pkg_200yuan', 'pkg_500yuan', 'pkg_1000yuan')
  `).run();
  const insCfg = db.prepare(
    `INSERT OR REPLACE INTO app_config(key, value, updated_at) VALUES (?, ?, ?)`,
  );
  insCfg.run('points_per_cny', '10', now);
  insCfg.run('currency', 'CNY', now);
}

function addNotificationQueueTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS notification_queue (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL,
      kind        TEXT NOT NULL DEFAULT 'system',
      title       TEXT NOT NULL,
      body        TEXT NOT NULL,
      created_at  INTEGER NOT NULL,
      delivered_at INTEGER,
      metadata_json TEXT
    );
  `);
}

function addNotificationsTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS notifications (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL,
      type        TEXT NOT NULL DEFAULT 'system',
      title       TEXT NOT NULL,
      body        TEXT NOT NULL,
      data_json   TEXT,
      is_read     INTEGER NOT NULL DEFAULT 0,
      read_at     INTEGER,
      created_at  INTEGER NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_notification_preferences (
      id                  TEXT PRIMARY KEY,
      user_id             TEXT NOT NULL UNIQUE,
      push_enabled        INTEGER NOT NULL DEFAULT 1,
      email_enabled       INTEGER NOT NULL DEFAULT 1,
      in_app_enabled      INTEGER NOT NULL DEFAULT 1,
      quiet_hours_start   TEXT,
      quiet_hours_end     TEXT,
      created_at          INTEGER NOT NULL,
      updated_at          INTEGER NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read, created_at DESC);`);
}

function addUserPetPreferencesTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_pet_preferences (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL UNIQUE,
      pet_json    TEXT NOT NULL,
      created_at  INTEGER NOT NULL,
      updated_at  INTEGER NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_user_pet_preferences_user
      ON user_pet_preferences(user_id);
  `);
}

export function getUserPetPreference(db: SqliteDb, userId: string): unknown | null {
  const row = db.prepare(
    `SELECT pet_json AS petJson FROM user_pet_preferences WHERE user_id = ?`,
  ).get(userId) as { petJson?: string } | undefined;
  if (!row?.petJson) return null;
  try {
    return JSON.parse(row.petJson) as unknown;
  } catch {
    return null;
  }
}

export function upsertUserPetPreference(
  db: SqliteDb,
  userId: string,
  pet: unknown,
): void {
  const now = Date.now();
  db.prepare(`
    INSERT INTO user_pet_preferences (id, user_id, pet_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      pet_json = excluded.pet_json,
      updated_at = excluded.updated_at
  `).run(
    `upp_${randomUUID()}`,
    userId,
    JSON.stringify(pet),
    now,
    now,
  );
}

// ---------- notifications ----------

export type NotificationType = 'render_complete' | 'render_failed' | 'points_low' | 'system';

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt: number | null;
  createdAt: number;
}

export interface NotificationPreferences {
  pushEnabled: boolean;
  emailEnabled: boolean;
  inAppEnabled: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

function normalizeNotification(row: DbRow): Notification {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    type: row.type as NotificationType,
    title: row.title as string,
    body: row.body as string,
    data: row.data_json ? JSON.parse(row.data_json as string) : undefined,
    isRead: Boolean(row.is_read),
    readAt: row.read_at ? Number(row.read_at) : null,
    createdAt: Number(row.created_at),
  };
}

export function createNotification(
  db: SqliteDb,
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  data?: Record<string, unknown>,
): Notification {
  const id = `notif_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO notifications (id, user_id, type, title, body, data_json, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(
    id,
    userId,
    type,
    title,
    body,
    data ? JSON.stringify(data) : null,
    now,
  );
  const notif: Notification = {
    id,
    userId,
    type,
    title,
    body,
    isRead: false,
    readAt: null,
    createdAt: now,
  };
  if (data !== undefined) notif.data = data;
  return notif;
}

export function listNotifications(
  db: SqliteDb,
  userId: string,
  options: { page?: number; limit?: number; type?: NotificationType } = {},
): { notifications: Notification[]; total: number } {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));
  const offset = (page - 1) * limit;

  let whereClause = 'WHERE user_id = ?';
  const params: unknown[] = [userId];

  if (options.type) {
    whereClause += ' AND type = ?';
    params.push(options.type);
  }

  const countRow = db.prepare(
    `SELECT COUNT(*) as total FROM notifications ${whereClause}`,
  ).get(...params) as { total: number };

  const rows = db.prepare(
    `SELECT * FROM notifications ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
  ).all(...params, limit, offset) as DbRow[];

  return {
    notifications: rows.map(normalizeNotification),
    total: countRow.total,
  };
}

export function markNotificationRead(db: SqliteDb, notificationId: string, userId: string): boolean {
  const now = Date.now();
  const result = db.prepare(
    `UPDATE notifications SET is_read = 1, read_at = ? WHERE id = ? AND user_id = ? AND is_read = 0`,
  ).run(now, notificationId, userId);
  return result.changes > 0;
}

export function markAllNotificationsRead(db: SqliteDb, userId: string): number {
  const now = Date.now();
  const result = db.prepare(
    `UPDATE notifications SET is_read = 1, read_at = ? WHERE user_id = ? AND is_read = 0`,
  ).run(now, userId);
  return result.changes;
}

export function deleteNotification(db: SqliteDb, notificationId: string, userId: string): boolean {
  const result = db.prepare(
    `DELETE FROM notifications WHERE id = ? AND user_id = ?`,
  ).run(notificationId, userId);
  return result.changes > 0;
}

export function getUnreadNotificationCount(db: SqliteDb, userId: string): number {
  const row = db.prepare(
    `SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0`,
  ).get(userId) as { count: number };
  return row.count;
}

export function getNotificationPreferences(db: SqliteDb, userId: string): NotificationPreferences {
  const row = db.prepare(
    `SELECT push_enabled AS pushEnabled, email_enabled AS emailEnabled,
            in_app_enabled AS inAppEnabled, quiet_hours_start AS quietHoursStart,
            quiet_hours_end AS quietHoursEnd
       FROM user_notification_preferences WHERE user_id = ?`,
  ).get(userId) as DbRow | undefined;

  if (!row) {
    return {
      pushEnabled: true,
      emailEnabled: true,
      inAppEnabled: true,
      quietHoursStart: null,
      quietHoursEnd: null,
    };
  }

  return {
    pushEnabled: Boolean(row.pushEnabled),
    emailEnabled: Boolean(row.emailEnabled),
    inAppEnabled: Boolean(row.inAppEnabled),
    quietHoursStart: row.quietHoursStart as string | null,
    quietHoursEnd: row.quietHoursEnd as string | null,
  };
}

export function upsertNotificationPreferences(
  db: SqliteDb,
  userId: string,
  prefs: Partial<NotificationPreferences>,
): NotificationPreferences {
  const existing = getNotificationPreferences(db, userId);
  const now = Date.now();

  const merged: NotificationPreferences = {
    pushEnabled: prefs.pushEnabled ?? existing.pushEnabled,
    emailEnabled: prefs.emailEnabled ?? existing.emailEnabled,
    inAppEnabled: prefs.inAppEnabled ?? existing.inAppEnabled,
    quietHoursStart: prefs.quietHoursStart !== undefined ? prefs.quietHoursStart : existing.quietHoursStart,
    quietHoursEnd: prefs.quietHoursEnd !== undefined ? prefs.quietHoursEnd : existing.quietHoursEnd,
  };

  db.prepare(
    `INSERT INTO user_notification_preferences
       (id, user_id, push_enabled, email_enabled, in_app_enabled, quiet_hours_start, quiet_hours_end, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       push_enabled = excluded.push_enabled,
       email_enabled = excluded.email_enabled,
       in_app_enabled = excluded.in_app_enabled,
       quiet_hours_start = excluded.quiet_hours_start,
       quiet_hours_end = excluded.quiet_hours_end,
       updated_at = excluded.updated_at`,
  ).run(
    `np_${randomUUID().slice(0, 12)}`,
    userId,
    merged.pushEnabled ? 1 : 0,
    merged.emailEnabled ? 1 : 0,
    merged.inAppEnabled ? 1 : 0,
    merged.quietHoursStart,
    merged.quietHoursEnd,
    now,
    now,
  );

  return merged;
}

// ---------- usage_quotas ----------
export type QuotaType = 'images' | 'videos' | 'exports' | 'projects';

export interface UsageQuota {
  id: string;
  userId: string;
  quotaType: QuotaType;
  totalQuota: number;
  usedQuota: number;
  resetAt: number | null;
  createdAt: number;
  updatedAt: number;
}

function addUsageTables(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS usage_quotas (
      id            TEXT PRIMARY KEY,
      user_id       TEXT NOT NULL,
      quota_type    TEXT NOT NULL,
      total_quota   INTEGER NOT NULL,
      used_quota    INTEGER NOT NULL DEFAULT 0,
      reset_at      INTEGER,
      created_at    INTEGER NOT NULL,
      updated_at    INTEGER NOT NULL,
      UNIQUE(user_id, quota_type)
    );

    CREATE TABLE IF NOT EXISTS usage_logs (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL,
      action_type TEXT NOT NULL,
      points_cost INTEGER NOT NULL,
      metadata_json TEXT,
      created_at  INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_usage_quotas_user
      ON usage_quotas(user_id);
    CREATE INDEX IF NOT EXISTS idx_usage_logs_user
      ON usage_logs(user_id, created_at DESC);
  `);
}

function addExportJobsTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS export_jobs (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL,
      status      TEXT NOT NULL DEFAULT 'pending',
      scope       TEXT NOT NULL DEFAULT 'all',
      file_path   TEXT,
      error       TEXT,
      created_at  INTEGER NOT NULL,
      updated_at  INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_export_jobs_user
      ON export_jobs(user_id, created_at DESC);
  `);
}

// ---------- backups & backup_schedules ----------

function addBackupTables(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS backups (
      id              TEXT PRIMARY KEY,
      user_id         TEXT NOT NULL,
      project_id      TEXT NOT NULL,
      file_path       TEXT,
      file_size_bytes INTEGER,
      backup_type     TEXT NOT NULL DEFAULT 'manual',
      status          TEXT NOT NULL DEFAULT 'pending',
      error_message   TEXT,
      created_at      INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_backups_user
      ON backups(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_backups_project
      ON backups(project_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS backup_schedules (
      id              TEXT PRIMARY KEY,
      user_id         TEXT NOT NULL UNIQUE,
      schedule_type   TEXT NOT NULL DEFAULT 'none',
      enabled         INTEGER NOT NULL DEFAULT 1,
      last_run_at     INTEGER,
      next_run_at     INTEGER,
      created_at      INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_backup_meta (
      project_id      TEXT PRIMARY KEY,
      last_backup_at  INTEGER
    );
  `);
}

// Backup types and functions
export interface BackupRecord {
  id: string;
  userId: string;
  projectId: string;
  filePath: string | null;
  fileSizeBytes: number | null;
  backupType: 'auto' | 'manual';
  status: 'pending' | 'completed' | 'failed';
  errorMessage: string | null;
  createdAt: number;
}

export interface BackupSchedule {
  id: string;
  userId: string;
  scheduleType: 'daily' | 'weekly' | 'monthly' | 'off';
  enabled: boolean;
  lastRunAt: number | null;
  nextRunAt: number | null;
  createdAt: number;
}

export function getBackupSchedule(db: SqliteDb, userId: string): BackupSchedule | null {
  const row = db.prepare(`
    SELECT id, user_id AS userId, schedule_type AS scheduleType, enabled,
           last_run_at AS lastRunAt, next_run_at AS nextRunAt, created_at AS createdAt
    FROM backup_schedules WHERE user_id = ?
  `).get(userId) as {
    id: string;
    userId: string;
    scheduleType: string;
    enabled: number;
    lastRunAt: number | null;
    nextRunAt: number | null;
    createdAt: number;
  } | undefined;
  if (!row) return null;
  return {
    ...row,
    scheduleType: (row.scheduleType === 'none' ? 'off' : row.scheduleType) as BackupSchedule['scheduleType'],
    enabled: Boolean(row.enabled),
    lastRunAt: row.lastRunAt ?? null,
    nextRunAt: row.nextRunAt ?? null,
    createdAt: Number(row.createdAt),
  };
}

export function updateBackupScheduleLastRun(db: SqliteDb, userId: string): void {
  const now = Date.now();
  const schedule = getBackupSchedule(db, userId);
  if (!schedule || schedule.scheduleType === 'off') return;

  const nextRunAt = calculateNextRunTime(schedule.scheduleType, now);
  db.prepare(`
    UPDATE backup_schedules SET last_run_at = ?, next_run_at = ? WHERE user_id = ?
  `).run(now, nextRunAt, userId);
}

export function getProjectsNeedingBackup(db: SqliteDb, userId: string): string[] {
  const rows = db.prepare(`
    SELECT p.id FROM projects p
    LEFT JOIN project_backup_meta pbm ON pbm.project_id = p.id
    WHERE p.user_id = ?
    AND (pbm.last_backup_at IS NULL OR pbm.last_backup_at < p.updated_at)
    ORDER BY p.updated_at DESC
  `).all(userId) as { id: string }[];
  return rows.map(r => r.id);
}

export function updateProjectBackupMeta(db: SqliteDb, projectId: string): void {
  const now = Date.now();
  db.prepare(`
    INSERT INTO project_backup_meta (project_id, last_backup_at)
    VALUES (?, ?)
    ON CONFLICT(project_id) DO UPDATE SET last_backup_at = excluded.last_backup_at
  `).run(projectId, now);
}

function calculateNextRunTime(scheduleType: string, fromTime: number): number {
  const date = new Date(fromTime);
  switch (scheduleType) {
    case 'daily':
      date.setDate(date.getDate() + 1);
      date.setHours(2, 0, 0, 0);
      break;
    case 'weekly':
      date.setDate(date.getDate() + 7);
      date.setHours(2, 0, 0, 0);
      break;
    case 'monthly':
      date.setMonth(date.getMonth() + 1);
      date.setDate(1);
      date.setHours(2, 0, 0, 0);
      break;
    default:
      return 0;
  }
  return date.getTime();
}

// ---------- user_skills ----------

function addUserSkillsTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_skills (
      id              TEXT PRIMARY KEY,
      user_id         TEXT NOT NULL,
      name            TEXT NOT NULL,
      description     TEXT NOT NULL DEFAULT '',
      icon            TEXT NOT NULL DEFAULT '⚡',
      category        TEXT NOT NULL DEFAULT 'other',
      tags_json       TEXT NOT NULL DEFAULT '[]',
      prompts_json    TEXT NOT NULL DEFAULT '{}',
      parameters_json TEXT NOT NULL DEFAULT '[]',
      ui_config_json  TEXT NOT NULL DEFAULT '{}',
      is_published    INTEGER NOT NULL DEFAULT 0,
      created_at      INTEGER NOT NULL,
      updated_at      INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_user_skills_user
      ON user_skills(user_id, updated_at DESC);
  `);
}

// ---------- project_tags, project_folders, project_folder_assignments ----------

function addProjectMetaTables(db: SqliteDb): void {
  // Add tags column to projects table
  const projectCols = db.prepare(`PRAGMA table_info(projects)`).all() as DbRow[];
  if (!projectCols.some((c: DbRow) => c.name === 'tags')) {
    db.exec(`ALTER TABLE projects ADD COLUMN tags TEXT`);
  }
  if (!projectCols.some((c: DbRow) => c.name === 'folder_id')) {
    db.exec(`ALTER TABLE projects ADD COLUMN folder_id TEXT`);
  }

  // Create project_tags table
  db.exec(`
    CREATE TABLE IF NOT EXISTS project_tags (
      id          TEXT PRIMARY KEY,
      project_id  TEXT NOT NULL,
      tag         TEXT NOT NULL,
      user_id     TEXT NOT NULL,
      created_at  INTEGER NOT NULL,
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
      UNIQUE(project_id, tag)
    );
    CREATE INDEX IF NOT EXISTS idx_project_tags_user
      ON project_tags(user_id, tag);
    CREATE INDEX IF NOT EXISTS idx_project_tags_project
      ON project_tags(project_id);
  `);

  // Create project_folders table
  db.exec(`
    CREATE TABLE IF NOT EXISTS project_folders (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      user_id     TEXT NOT NULL,
      parent_id   TEXT,
      created_at  INTEGER NOT NULL,
      FOREIGN KEY(parent_id) REFERENCES project_folders(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_project_folders_user
      ON project_folders(user_id);
    CREATE INDEX IF NOT EXISTS idx_project_folders_parent
      ON project_folders(parent_id);
  `);

  // Create project_folder_assignments table
  db.exec(`
    CREATE TABLE IF NOT EXISTS project_folder_assignments (
      project_id  TEXT NOT NULL,
      folder_id   TEXT NOT NULL,
      PRIMARY KEY(project_id, folder_id),
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY(folder_id) REFERENCES project_folders(id) ON DELETE CASCADE
    );
  `);
}

// ---------- review_tables: project_reviews, review_comments, review_likes, project_collaborators ----------

function addReviewTables(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS project_reviews (
      id          TEXT PRIMARY KEY,
      project_id  TEXT NOT NULL,
      user_id     TEXT NOT NULL,
      status      TEXT NOT NULL DEFAULT 'pending',
      created_at  INTEGER NOT NULL,
      updated_at  INTEGER NOT NULL,
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_project_reviews_project
      ON project_reviews(project_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS review_comments (
      id          TEXT PRIMARY KEY,
      review_id   TEXT NOT NULL,
      user_id     TEXT NOT NULL,
      content     TEXT NOT NULL,
      created_at  INTEGER NOT NULL,
      FOREIGN KEY(review_id) REFERENCES project_reviews(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_review_comments_review
      ON review_comments(review_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS review_likes (
      id          TEXT PRIMARY KEY,
      review_id   TEXT NOT NULL,
      user_id     TEXT NOT NULL,
      created_at  INTEGER NOT NULL,
      FOREIGN KEY(review_id) REFERENCES project_reviews(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(review_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_review_likes_review
      ON review_likes(review_id);

    CREATE TABLE IF NOT EXISTS project_collaborators (
      id          TEXT PRIMARY KEY,
      project_id  TEXT NOT NULL,
      user_id     TEXT NOT NULL,
      role        TEXT NOT NULL DEFAULT 'viewer',
      created_at  INTEGER NOT NULL,
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(project_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_project_collaborators_project
      ON project_collaborators(project_id);
  `);
}

// Review types
export type ReviewStatus = 'pending' | 'in_review' | 'approved' | 'rejected';
export type CollaboratorRole = 'owner' | 'reviewer' | 'viewer';

export interface ProjectReview {
  id: string;
  projectId: string;
  userId: string;
  status: ReviewStatus;
  createdAt: number;
  updatedAt: number;
}

export interface ReviewComment {
  id: string;
  reviewId: string;
  userId: string;
  content: string;
  createdAt: number;
}

export interface ReviewLike {
  id: string;
  reviewId: string;
  userId: string;
  createdAt: number;
}

export interface ProjectCollaborator {
  id: string;
  projectId: string;
  userId: string;
  role: CollaboratorRole;
  createdAt: number;
}

// Review CRUD functions

export function createReview(
  db: SqliteDb,
  projectId: string,
  userId: string,
): ProjectReview {
  const id = `rev_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO project_reviews (id, project_id, user_id, status, created_at, updated_at)
    VALUES (?, ?, ?, 'pending', ?, ?)
  `).run(id, projectId, userId, now, now);
  return { id, projectId, userId, status: 'pending', createdAt: now, updatedAt: now };
}

export function getReviewForProject(db: SqliteDb, projectId: string): ProjectReview | null {
  const row = db.prepare(`
    SELECT id, project_id AS projectId, user_id AS userId, status,
           created_at AS createdAt, updated_at AS updatedAt
    FROM project_reviews WHERE project_id = ?
    ORDER BY updated_at DESC LIMIT 1
  `).get(projectId) as ProjectReview | undefined;
  return row ?? null;
}

export function updateReviewStatus(
  db: SqliteDb,
  reviewId: string,
  status: ReviewStatus,
): ProjectReview | null {
  const now = Date.now();
  db.prepare(`
    UPDATE project_reviews SET status = ?, updated_at = ? WHERE id = ?
  `).run(status, now, reviewId);
  const row = db.prepare(`
    SELECT id, project_id AS projectId, user_id AS userId, status,
           created_at AS createdAt, updated_at AS updatedAt
    FROM project_reviews WHERE id = ?
  `).get(reviewId) as ProjectReview | undefined;
  return row ?? null;
}

export function listReviewComments(
  db: SqliteDb,
  reviewId: string,
): ReviewComment[] {
  const rows = db.prepare(`
    SELECT id, review_id AS reviewId, user_id AS userId, content,
           created_at AS createdAt
    FROM review_comments WHERE review_id = ?
    ORDER BY created_at ASC
  `).all(reviewId) as ReviewComment[];
  return rows;
}

export function addReviewComment(
  db: SqliteDb,
  reviewId: string,
  userId: string,
  content: string,
): ReviewComment {
  const id = `rc_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO review_comments (id, review_id, user_id, content, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, reviewId, userId, content, now);
  return { id, reviewId, userId, content, createdAt: now };
}

export function deleteReviewComment(db: SqliteDb, commentId: string): boolean {
  const result = db.prepare(`DELETE FROM review_comments WHERE id = ?`).run(commentId);
  return result.changes > 0;
}

export function getReviewLikeCount(db: SqliteDb, reviewId: string): number {
  const row = db.prepare(`
    SELECT COUNT(*) as count FROM review_likes WHERE review_id = ?
  `).get(reviewId) as { count: number };
  return row.count;
}

export function hasUserLikedReview(db: SqliteDb, reviewId: string, userId: string): boolean {
  const row = db.prepare(`
    SELECT 1 FROM review_likes WHERE review_id = ? AND user_id = ?
  `).get(reviewId, userId);
  return !!row;
}

export function toggleReviewLike(
  db: SqliteDb,
  reviewId: string,
  userId: string,
): { liked: boolean; count: number } {
  const existing = hasUserLikedReview(db, reviewId, userId);
  if (existing) {
    db.prepare(`DELETE FROM review_likes WHERE review_id = ? AND user_id = ?`).run(reviewId, userId);
  } else {
    const id = `rl_${randomUUID().slice(0, 12)}`;
    const now = Date.now();
    db.prepare(`
      INSERT INTO review_likes (id, review_id, user_id, created_at)
      VALUES (?, ?, ?, ?)
    `).run(id, reviewId, userId, now);
  }
  return { liked: !existing, count: getReviewLikeCount(db, reviewId) };
}

export function addCollaborator(
  db: SqliteDb,
  projectId: string,
  userId: string,
  role: CollaboratorRole,
): ProjectCollaborator {
  const id = `col_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO project_collaborators (id, project_id, user_id, role, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(project_id, user_id) DO UPDATE SET role = excluded.role
  `).run(id, projectId, userId, role, now);
  const row = db.prepare(`
    SELECT id, project_id AS projectId, user_id AS userId, role,
           created_at AS createdAt
    FROM project_collaborators WHERE project_id = ? AND user_id = ?
  `).get(projectId, userId) as ProjectCollaborator;
  return row;
}

export function getCollaborators(db: SqliteDb, projectId: string): ProjectCollaborator[] {
  const rows = db.prepare(`
    SELECT id, project_id AS projectId, user_id AS userId, role,
           created_at AS createdAt
    FROM project_collaborators WHERE project_id = ?
    ORDER BY created_at ASC
  `).all(projectId) as ProjectCollaborator[];
  return rows;
}

export function getUserRole(db: SqliteDb, projectId: string, userId: string): CollaboratorRole | null {
  const row = db.prepare(`
    SELECT role FROM project_collaborators WHERE project_id = ? AND user_id = ?
  `).get(projectId, userId) as { role: CollaboratorRole } | undefined;
  return row?.role ?? null;
}

export function removeCollaborator(db: SqliteDb, projectId: string, userId: string): boolean {
  const result = db.prepare(`
    DELETE FROM project_collaborators WHERE project_id = ? AND user_id = ?
  `).run(projectId, userId);
  return result.changes > 0;
}

// Tag types and functions
export interface ProjectTag {
  id: string;
  projectId: string;
  tag: string;
  userId: string;
  createdAt: number;
}

export interface ProjectFolder {
  id: string;
  name: string;
  userId: string;
  parentId: string | null;
  createdAt: number;
}

export function createTag(db: SqliteDb, projectId: string, tag: string, userId: string): ProjectTag {
  const id = `tag_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO project_tags (id, project_id, tag, user_id, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, projectId, tag, userId, now);
  return { id, projectId, tag, userId, createdAt: now };
}

export function listTagsForProject(db: SqliteDb, projectId: string): ProjectTag[] {
  const rows = db.prepare(`
    SELECT id, project_id AS projectId, tag, user_id AS userId, created_at AS createdAt
    FROM project_tags WHERE project_id = ? ORDER BY tag
  `).all(projectId) as ProjectTag[];
  return rows;
}

export function addTagToProject(db: SqliteDb, projectId: string, tag: string, userId: string): ProjectTag | null {
  const existing = db.prepare(`SELECT 1 FROM project_tags WHERE project_id = ? AND tag = ?`).get(projectId, tag);
  if (existing) return null;
  return createTag(db, projectId, tag, userId);
}

export function removeTagFromProject(db: SqliteDb, projectId: string, tag: string): boolean {
  const result = db.prepare(`DELETE FROM project_tags WHERE project_id = ? AND tag = ?`).run(projectId, tag);
  return result.changes > 0;
}

export function deleteTag(db: SqliteDb, id: string): boolean {
  const result = db.prepare(`DELETE FROM project_tags WHERE id = ?`).run(id);
  return result.changes > 0;
}

export function listProjectsByTag(db: SqliteDb, tag: string, userId: string): string[] {
  const rows = db.prepare(`
    SELECT p.id FROM projects p
    JOIN project_tags pt ON pt.project_id = p.id
    WHERE pt.tag = ? AND p.user_id = ?
  `).all(tag, userId) as { id: string }[];
  return rows.map(r => r.id);
}

export function listAllTagsForUser(db: SqliteDb, userId: string): string[] {
  const rows = db.prepare(`
    SELECT DISTINCT tag FROM project_tags WHERE user_id = ? ORDER BY tag
  `).all(userId) as { tag: string }[];
  return rows.map(r => r.tag);
}

export function createFolder(db: SqliteDb, name: string, userId: string, parentId?: string | null): ProjectFolder {
  const id = `fld_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO project_folders (id, name, user_id, parent_id, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, name, userId, parentId ?? null, now);
  return { id, name, userId, parentId: parentId ?? null, createdAt: now };
}

export function listFolders(db: SqliteDb, userId: string): ProjectFolder[] {
  const rows = db.prepare(`
    SELECT id, name, user_id AS userId, parent_id AS parentId, created_at AS createdAt
    FROM project_folders WHERE user_id = ? ORDER BY name
  `).all(userId) as ProjectFolder[];
  return rows;
}

export function updateFolder(db: SqliteDb, id: string, userId: string, name: string): ProjectFolder | null {
  const existing = db.prepare(`SELECT * FROM project_folders WHERE id = ? AND user_id = ?`).get(id, userId) as DbRow | undefined;
  if (!existing) return null;
  db.prepare(`UPDATE project_folders SET name = ? WHERE id = ? AND user_id = ?`).run(name, id, userId);
  return { ...existing, name } as ProjectFolder;
}

export function deleteFolder(db: SqliteDb, id: string, userId: string): boolean {
  const result = db.prepare(`DELETE FROM project_folders WHERE id = ? AND user_id = ?`).run(id, userId);
  return result.changes > 0;
}

export function assignProjectToFolder(db: SqliteDb, projectId: string, folderId: string, userId: string): boolean {
  try {
    db.prepare(`
      INSERT OR IGNORE INTO project_folder_assignments (project_id, folder_id)
      VALUES (?, ?)
    `).run(projectId, folderId);
    // Update the project's folder_id column for quick lookup
    db.prepare(`UPDATE projects SET folder_id = ? WHERE id = ? AND user_id = ?`).run(folderId, projectId, userId);
    return true;
  } catch {
    return false;
  }
}

export function unassignProjectFromFolder(db: SqliteDb, projectId: string, folderId: string, userId: string): boolean {
  const result = db.prepare(`DELETE FROM project_folder_assignments WHERE project_id = ? AND folder_id = ?`).run(projectId, folderId);
  if (result.changes > 0) {
    // Clear the project's folder_id if it matches
    db.prepare(`UPDATE projects SET folder_id = NULL WHERE id = ? AND user_id = ? AND folder_id = ?`).run(projectId, userId, folderId);
  }
  return result.changes > 0;
}

export function listProjectsInFolder(db: SqliteDb, folderId: string, userId: string): string[] {
  const rows = db.prepare(`
    SELECT pfa.project_id FROM project_folder_assignments pfa
    JOIN projects p ON p.id = pfa.project_id
    WHERE pfa.folder_id = ? AND p.user_id = ?
  `).all(folderId, userId) as { project_id: string }[];
  return rows.map(r => r.project_id);
}

export function getProjectFolders(db: SqliteDb, projectId: string): ProjectFolder[] {
  const rows = db.prepare(`
    SELECT pf.id, pf.name, pf.user_id AS userId, pf.parent_id AS parentId, pf.created_at AS createdAt
    FROM project_folders pf
    JOIN project_folder_assignments pfa ON pfa.folder_id = pf.id
    WHERE pfa.project_id = ?
  `).all(projectId) as ProjectFolder[];
  return rows;
}

export function getUnfiledProjects(db: SqliteDb, userId: string): string[] {
  const rows = db.prepare(`
    SELECT p.id FROM projects p
    WHERE p.user_id = ?
      AND NOT EXISTS (
        SELECT 1 FROM project_folder_assignments pfa WHERE pfa.project_id = p.id
      )
    ORDER BY p.updated_at DESC
  `).all(userId) as { id: string }[];
  return rows.map(r => r.id);
}

// ---------- export_jobs ----------

export interface ExportJob {
  id: string;
  userId: string;
  status: 'pending' | 'processing' | 'ready' | 'failed';
  scope: 'all' | 'projects' | 'points';
  filePath: string | null;
  error: string | null;
  createdAt: number;
  updatedAt: number;
}

export function createExportJob(db: SqliteDb, userId: string, scope: 'all' | 'projects' | 'points' = 'all'): ExportJob {
  const id = `exp_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO export_jobs (id, user_id, status, scope, created_at, updated_at)
    VALUES (?, ?, 'pending', ?, ?, ?)
  `).run(id, userId, scope, now, now);
  return getExportJob(db, id)!;
}

export function getExportJob(db: SqliteDb, id: string): ExportJob | null {
  const row = db.prepare(`
    SELECT id, user_id AS userId, status, scope, file_path AS filePath,
           error, created_at AS createdAt, updated_at AS updatedAt
    FROM export_jobs WHERE id = ?
  `).get(id) as {
    id: string;
    userId: string;
    status: string;
    scope: string;
    filePath: string | null;
    error: string | null;
    createdAt: number;
    updatedAt: number;
  } | undefined;
  if (!row) return null;
  return {
    ...row,
    status: row.status as ExportJob['status'],
    scope: row.scope as ExportJob['scope'],
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
}

export function getExportJobForUser(db: SqliteDb, id: string, userId: string): ExportJob | null {
  const row = db.prepare(`
    SELECT id, user_id AS userId, status, scope, file_path AS filePath,
           error, created_at AS createdAt, updated_at AS updatedAt
    FROM export_jobs WHERE id = ? AND user_id = ?
  `).get(id, userId) as {
    id: string;
    userId: string;
    status: string;
    scope: string;
    filePath: string | null;
    error: string | null;
    createdAt: number;
    updatedAt: number;
  } | undefined;
  if (!row) return null;
  return {
    ...row,
    status: row.status as ExportJob['status'],
    scope: row.scope as ExportJob['scope'],
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
}

export function updateExportJobStatus(
  db: SqliteDb,
  id: string,
  status: ExportJob['status'],
  filePath?: string | null,
  error?: string | null,
): void {
  const now = Date.now();
  db.prepare(`
    UPDATE export_jobs SET status = ?, file_path = ?, error = ?, updated_at = ?
    WHERE id = ?
  `).run(status, filePath ?? null, error ?? null, now, id);
}

// Default quotas for new users (monthly)
const DEFAULT_QUOTAS: Record<QuotaType, number> = {
  images: 50,
  videos: 10,
  exports: 100,
  projects: 20,
};

function ensureUserQuotas(db: SqliteDb, userId: string): void {
  const now = Date.now();
  const startOfNextMonth = new Date();
  startOfNextMonth.setMonth(startOfNextMonth.getMonth() + 1, 1);
  startOfNextMonth.setHours(0, 0, 0, 0);
  const resetAt = startOfNextMonth.getTime();

  for (const [quotaType, totalQuota] of Object.entries(DEFAULT_QUOTAS)) {
    db.prepare(`
      INSERT OR IGNORE INTO usage_quotas
        (id, user_id, quota_type, total_quota, used_quota, reset_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, 0, ?, ?, ?)
    `).run(
      `uq_${randomUUID().slice(0, 8)}`,
      userId,
      quotaType,
      totalQuota,
      resetAt,
      now,
      now,
    );
  }
}

export function getUserQuotas(db: SqliteDb, userId: string): UsageQuota[] {
  ensureUserQuotas(db, userId);
  const now = Date.now();

  // Check if any quotas need reset (new month)
  const quotas = db.prepare(`
    SELECT id, user_id AS userId, quota_type AS quotaType,
           total_quota AS totalQuota, used_quota AS usedQuota,
           reset_at AS resetAt, created_at AS createdAt, updated_at AS updatedAt
    FROM usage_quotas WHERE user_id = ?
  `).all(userId) as UsageQuota[];

  // Reset quotas if needed
  for (const quota of quotas) {
    if (quota.resetAt && now > quota.resetAt) {
      const startOfNextMonth = new Date();
      startOfNextMonth.setMonth(startOfNextMonth.getMonth() + 1, 1);
      startOfNextMonth.setHours(0, 0, 0, 0);
      const newResetAt = startOfNextMonth.getTime();
      db.prepare(`
        UPDATE usage_quotas
        SET used_quota = 0, reset_at = ?, updated_at = ?
        WHERE id = ?
      `).run(newResetAt, now, quota.id);
      quota.usedQuota = 0;
      quota.resetAt = newResetAt;
    }
  }

  return quotas;
}

export function consumeQuota(
  db: SqliteDb,
  userId: string,
  quotaType: QuotaType,
  cost: number,
  metadata?: Record<string, unknown>,
): { ok: true; remainingQuota: number } | { ok: false; reason: 'quota_exceeded' } {
  const quotas = getUserQuotas(db, userId);
  const quota = quotas.find((q) => q.quotaType === quotaType);

  if (!quota) {
    throw new Error(`Unknown quota type: ${quotaType}`);
  }

  const remaining = quota.totalQuota - quota.usedQuota - cost;
  if (remaining < 0) {
    return { ok: false, reason: 'quota_exceeded' };
  }

  const now = Date.now();
  db.prepare(`
    UPDATE usage_quotas
    SET used_quota = used_quota + ?, updated_at = ?
    WHERE id = ?
  `).run(cost, now, quota.id);

  // Log the usage
  db.prepare(`
    INSERT INTO usage_logs
      (id, user_id, action_type, points_cost, metadata_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    `ul_${randomUUID().slice(0, 8)}`,
    userId,
    `${quotaType}_generate`,
    cost,
    metadata ? JSON.stringify(metadata) : null,
    now,
  );

  return { ok: true, remainingQuota: quota.totalQuota - quota.usedQuota - cost };
}

export function getUsageLogs(
  db: SqliteDb,
  userId: string,
  options?: {
    actionType?: string;
    limit?: number;
    offset?: number;
  },
): { logs: Array<{
  id: string;
  actionType: string;
  pointsCost: number;
  metadata: Record<string, unknown> | null;
  createdAt: number;
}>; total: number } {
  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 200);
  const offset = Math.max(options?.offset ?? 0, 0);

  let whereClause = 'WHERE user_id = ?';
  const params: (string | number)[] = [userId];

  if (options?.actionType) {
    whereClause += ' AND action_type = ?';
    params.push(options.actionType);
  }

  const countRow = db.prepare(
    `SELECT COUNT(*) AS count FROM usage_logs ${whereClause}`,
  ).get(...params) as { count: number };

  const rows = db.prepare(`
    SELECT id, action_type AS actionType, points_cost AS pointsCost,
           metadata_json AS metadataJson, created_at AS createdAt
    FROM usage_logs ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset) as Array<{
    id: string;
    actionType: string;
    pointsCost: number;
    metadataJson: string | null;
    createdAt: number;
  }>;

  return {
    logs: rows.map((r) => ({
      id: r.id,
      actionType: r.actionType,
      pointsCost: Number(r.pointsCost),
      metadata: r.metadataJson ? parseJsonOrUndef(r.metadataJson) : null,
      createdAt: Number(r.createdAt),
    })),
    total: Number(countRow.count),
  };
}

export function getUsageSummary(
  db: SqliteDb,
  userId: string,
): { thisMonth: Record<QuotaType, { used: number; total: number }>; allTime: { totalPoints: number; actionCounts: Record<string, number> } } {
  const quotas = getUserQuotas(db, userId);

  // This month usage from quotas
  const thisMonth: Record<QuotaType, { used: number; total: number }> = {
    images: { used: 0, total: 0 },
    videos: { used: 0, total: 0 },
    exports: { used: 0, total: 0 },
    projects: { used: 0, total: 0 },
  };

  for (const q of quotas) {
    if (q.quotaType in thisMonth) {
      thisMonth[q.quotaType as QuotaType] = {
        used: q.usedQuota,
        total: q.totalQuota,
      };
    }
  }

  // All-time from usage_logs
  const allTimeRows = db.prepare(`
    SELECT action_type AS actionType, points_cost AS pointsCost
    FROM usage_logs WHERE user_id = ?
  `).all(userId) as Array<{ actionType: string; pointsCost: number }>;

  let totalPoints = 0;
  const actionCounts: Record<string, number> = {};

  for (const row of allTimeRows) {
    totalPoints += Number(row.pointsCost);
    actionCounts[row.actionType] = (actionCounts[row.actionType] || 0) + 1;
  }

  return { thisMonth, allTime: { totalPoints, actionCounts } };
}

// ---------- shared_links ----------

function addSharedLinksTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS shared_links (
      id          TEXT PRIMARY KEY,
      project_id  TEXT NOT NULL,
      created_by  TEXT NOT NULL,
      token       TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      expires_at  INTEGER,
      max_views   INTEGER,
      view_count  INTEGER NOT NULL DEFAULT 0,
      created_at  INTEGER NOT NULL,
      is_active   INTEGER NOT NULL DEFAULT 1
    );
  `);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_shared_links_token ON shared_links(token);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_shared_links_project ON shared_links(project_id);`);
}

export interface SharedLink {
  id: string;
  projectId: string;
  createdBy: string;
  token: string;
  passwordHash: string | null;
  expiresAt: number | null;
  maxViews: number | null;
  viewCount: number;
  createdAt: number;
  isActive: boolean;
}

export function createSharedLink(
  db: SqliteDb,
  input: {
    projectId: string;
    createdBy: string;
    token: string;
    passwordHash?: string | null;
    expiresAt?: number | null;
    maxViews?: number | null;
  },
): SharedLink {
  const id = `sl_${randomUUID().slice(0, 8)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO shared_links
      (id, project_id, created_by, token, password_hash, expires_at, max_views, view_count, created_at, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 1)
  `).run(
    id,
    input.projectId,
    input.createdBy,
    input.token,
    input.passwordHash ?? null,
    input.expiresAt ?? null,
    input.maxViews ?? null,
    now,
  );
  return getSharedLinkById(db, id)!;
}

export function getSharedLinkById(db: SqliteDb, id: string): SharedLink | null {
  const row = db.prepare(`
    SELECT id, project_id AS projectId, created_by AS createdBy, token, password_hash AS passwordHash,
           expires_at AS expiresAt, max_views AS maxViews, view_count AS viewCount,
           created_at AS createdAt, is_active AS isActive
    FROM shared_links WHERE id = ?
  `).get(id) as DbRow | undefined;
  return row ? normalizeSharedLink(row) : null;
}

export function getSharedLinkByToken(db: SqliteDb, token: string): SharedLink | null {
  const row = db.prepare(`
    SELECT id, project_id AS projectId, created_by AS createdBy, token, password_hash AS passwordHash,
           expires_at AS expiresAt, max_views AS maxViews, view_count AS viewCount,
           created_at AS createdAt, is_active AS isActive
    FROM shared_links WHERE token = ?
  `).get(token) as DbRow | undefined;
  return row ? normalizeSharedLink(row) : null;
}

export function getActiveShareLink(db: SqliteDb, projectId: string): SharedLink | null {
  const row = db.prepare(`
    SELECT id, project_id AS projectId, created_by AS createdBy, token, password_hash AS passwordHash,
           expires_at AS expiresAt, max_views AS maxViews, view_count AS viewCount,
           created_at AS createdAt, is_active AS isActive
    FROM shared_links WHERE project_id = ? AND is_active = 1
    ORDER BY created_at DESC LIMIT 1
  `).get(projectId) as DbRow | undefined;
  return row ? normalizeSharedLink(row) : null;
}

export function incrementSharedLinkViewCount(db: SqliteDb, id: string): void {
  db.prepare(`UPDATE shared_links SET view_count = view_count + 1 WHERE id = ?`).run(id);
}

export function deactivateSharedLink(db: SqliteDb, projectId: string, userId: string): boolean {
  const result = db.prepare(
    `UPDATE shared_links SET is_active = 0 WHERE project_id = ? AND created_by = ? AND is_active = 1`,
  ).run(projectId, userId);
  return result.changes > 0;
}

function normalizeSharedLink(row: DbRow): SharedLink {
  return {
    id: row.id,
    projectId: row.projectId,
    createdBy: row.createdBy,
    token: row.token,
    passwordHash: row.passwordHash ?? null,
    expiresAt: row.expiresAt == null ? null : Number(row.expiresAt),
    maxViews: row.maxViews == null ? null : Number(row.maxViews),
    viewCount: Number(row.viewCount),
    createdAt: Number(row.createdAt),
    isActive: Boolean(row.isActive),
  };
}

function addArtifactVersionsTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS artifact_versions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      artifact_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      source TEXT NOT NULL,
      snapshot_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      created_by TEXT NOT NULL,
      comment TEXT,
      branch_id TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_artifact_versions_artifact
      ON artifact_versions(artifact_id, version_number DESC);
    CREATE INDEX IF NOT EXISTS idx_artifact_versions_project
      ON artifact_versions(project_id);
    CREATE INDEX IF NOT EXISTS idx_artifact_versions_branch
      ON artifact_versions(branch_id);
  `);
  // Add branch_id column if not exists (for existing tables)
  const cols = db.prepare(`PRAGMA table_info(artifact_versions)`).all() as DbRow[];
  if (!cols.some((c: DbRow) => c.name === 'branch_id')) {
    db.exec(`ALTER TABLE artifact_versions ADD COLUMN branch_id TEXT`);
  }
}

// ---------- admin_audit_log ----------

function addAuditLogTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_audit_log (
      id            TEXT PRIMARY KEY,
      actor_id      TEXT NOT NULL,
      actor_email   TEXT NOT NULL,
      action        TEXT NOT NULL,
      target_type   TEXT,
      target_id     TEXT,
      metadata_json TEXT,
      ip_address    TEXT,
      created_at    INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_admin_audit_log_actor
      ON admin_audit_log(actor_id);
    CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created
      ON admin_audit_log(created_at DESC);
  `);
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: number;
}

function normalizeAuditLog(row: Record<string, unknown>): AuditLog {
  return {
    id: row.id as string,
    actorId: row.actor_id as string,
    actorEmail: row.actor_email as string,
    action: row.action as string,
    targetType: (row.target_type as string | null) ?? null,
    targetId: (row.target_id as string | null) ?? null,
    metadata: row.metadata_json ? JSON.parse(row.metadata_json as string) : null,
    ipAddress: (row.ip_address as string | null) ?? null,
    createdAt: Number(row.created_at),
  };
}

export function createAuditLog(
  db: SqliteDb,
  params: {
    actorId: string;
    actorEmail: string;
    action: string;
    targetType?: string | null;
    targetId?: string | null;
    metadata?: Record<string, unknown> | null;
    ipAddress?: string | null;
  },
): AuditLog {
  const id = `audit_${randomUUID().slice(0, 16)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO admin_audit_log
      (id, actor_id, actor_email, action, target_type, target_id, metadata_json, ip_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.actorId,
    params.actorEmail,
    params.action,
    params.targetType ?? null,
    params.targetId ?? null,
    params.metadata ? JSON.stringify(params.metadata) : null,
    params.ipAddress ?? null,
    now,
  );
  return {
    id,
    actorId: params.actorId,
    actorEmail: params.actorEmail,
    action: params.action,
    targetType: params.targetType ?? null,
    targetId: params.targetId ?? null,
    metadata: params.metadata ?? null,
    ipAddress: params.ipAddress ?? null,
    createdAt: now,
  };
}

export function listAuditLogs(
  db: SqliteDb,
  options: {
    actorId?: string;
    action?: string;
    targetType?: string;
    limit?: number;
    offset?: number;
  } = {},
): { logs: AuditLog[]; total: number } {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
  const offset = Math.max(options.offset ?? 0, 0);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (options.actorId) {
    conditions.push('actor_id = ?');
    params.push(options.actorId);
  }
  if (options.action) {
    conditions.push('action = ?');
    params.push(options.action);
  }
  if (options.targetType) {
    conditions.push('target_type = ?');
    params.push(options.targetType);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = db.prepare(`
    SELECT * FROM admin_audit_log
    ${whereClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset) as Record<string, unknown>[];

  const totalRow = db.prepare(`
    SELECT COUNT(*) AS count FROM admin_audit_log ${whereClause}
  `).get(...params) as { count: number };

  return {
    logs: rows.map(normalizeAuditLog),
    total: totalRow.count,
  };
}

export function getAuditLogStats(
  db: SqliteDb,
  options: { since?: number } = {},
): { actionCounts: Record<string, number>; total: number } {
  const since = options.since ?? Date.now() - 30 * 24 * 60 * 60 * 1000;

  const rows = db.prepare(`
    SELECT action, COUNT(*) AS count
    FROM admin_audit_log
    WHERE created_at >= ?
    GROUP BY action
  `).all(since) as { action: string; count: number }[];

  const totalRow = db.prepare(`
    SELECT COUNT(*) AS count FROM admin_audit_log WHERE created_at >= ?
  `).get(since) as { count: number };

  const actionCounts: Record<string, number> = {};
  for (const row of rows) {
    actionCounts[row.action] = row.count;
  }

  return { actionCounts, total: totalRow.count };
}

function addArtifactCommentsTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS artifact_comments (
      id TEXT PRIMARY KEY,
      artifact_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      content TEXT NOT NULL,
      position_x REAL,
      position_y REAL,
      resolved INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_artifact_comments_artifact
      ON artifact_comments(artifact_id, created_at DESC);
  `);
}

function addArtifactRatingsTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS artifact_ratings (
      id TEXT PRIMARY KEY,
      artifact_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      feedback TEXT,
      created_at INTEGER NOT NULL,
      UNIQUE(artifact_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_artifact_ratings_artifact
      ON artifact_ratings(artifact_id);
  `);
}

function addArtifactBranchesTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS artifact_branches (
      id TEXT PRIMARY KEY,
      artifact_id TEXT NOT NULL,
      parent_version_id TEXT,
      name TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_artifact_branches_artifact
      ON artifact_branches(artifact_id, is_active);
  `);
}

export function listEnabledPointPackages(db: SqliteDb): PointPackage[] {
  return db.prepare(
    `SELECT id, points, bonus_points, price_cny, enabled, sort_order, created_at
     FROM point_packages WHERE enabled = 1 ORDER BY sort_order ASC`,
  ).all() as PointPackage[];
}

export function getPointPackage(db: SqliteDb, id: string): PointPackage | null {
  return (db.prepare(
    `SELECT id, points, bonus_points, price_cny, enabled, sort_order, created_at
     FROM point_packages WHERE id = ?`,
  ).get(id) as PointPackage | undefined) ?? null;
}

export function getAppConfig(db: SqliteDb, key: string): string | null {
  const row = db.prepare(`SELECT value FROM app_config WHERE key = ?`).get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

// ---------- deployments ----------

const DEPLOYMENT_COLS = `id, project_id AS projectId, file_name AS fileName,
  provider_id AS providerId, url, deployment_id AS deploymentId,
  deployment_count AS deploymentCount, target, status,
  status_message AS statusMessage, reachable_at AS reachableAt,
  provider_metadata_json AS providerMetadataJson,
  created_at AS createdAt, updated_at AS updatedAt`;

export function listDeployments(db: SqliteDb, projectId: string) {
  return (db
    .prepare(
      `SELECT ${DEPLOYMENT_COLS}
         FROM deployments
        WHERE project_id = ?
        ORDER BY updated_at DESC`,
    )
    .all(projectId) as DbRow[])
    .map(normalizeDeployment);
}

export function getDeployment(db: SqliteDb, projectId: string, fileName: string, providerId: string) {
  const row = db
    .prepare(
      `SELECT ${DEPLOYMENT_COLS}
         FROM deployments
        WHERE project_id = ? AND file_name = ? AND provider_id = ?`,
    )
    .get(projectId, fileName, providerId) as DbRow | undefined;
  return row ? normalizeDeployment(row) : null;
}

export function getDeploymentById(db: SqliteDb, projectId: string, id: string) {
  const row = db
    .prepare(
      `SELECT ${DEPLOYMENT_COLS}
         FROM deployments
        WHERE project_id = ? AND id = ?`,
    )
    .get(projectId, id) as DbRow | undefined;
  return row ? normalizeDeployment(row) : null;
}

export function upsertDeployment(db: SqliteDb, deployment: DbRow) {
  const existing = getDeployment(
    db,
    deployment.projectId,
    deployment.fileName,
    deployment.providerId,
  );
  const now = Date.now();
  const inputProviderMetadata =
    deployment.providerMetadata === undefined
      ? existing?.providerMetadata
      : deployment.providerMetadata;
  const providerMetadata =
    deployment.cloudflarePages && typeof deployment.cloudflarePages === 'object'
      ? {
          ...(inputProviderMetadata && typeof inputProviderMetadata === 'object' && !Array.isArray(inputProviderMetadata)
            ? inputProviderMetadata
            : {}),
          cloudflarePages: deployment.cloudflarePages,
        }
      : inputProviderMetadata;
  const next = {
    id: existing?.id ?? deployment.id,
    projectId: deployment.projectId,
    fileName: deployment.fileName,
    providerId: deployment.providerId,
    url: deployment.url,
    deploymentId: deployment.deploymentId ?? null,
    deploymentCount:
      typeof deployment.deploymentCount === 'number'
        ? deployment.deploymentCount
        : (existing?.deploymentCount ?? 0) + 1,
    target: deployment.target ?? 'preview',
    status: deployment.status ?? existing?.status ?? 'ready',
    statusMessage: deployment.statusMessage ?? null,
    reachableAt: deployment.reachableAt ?? null,
    providerMetadata,
    createdAt: existing?.createdAt ?? deployment.createdAt ?? now,
    updatedAt: deployment.updatedAt ?? now,
  };
  const providerMetadataJson = stringifyJsonObjectOrNull(next.providerMetadata);
  db.prepare(
    `INSERT INTO deployments
       (id, project_id, file_name, provider_id, url, deployment_id,
        deployment_count, target, status, status_message, reachable_at,
        provider_metadata_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(project_id, file_name, provider_id) DO UPDATE SET
       url = excluded.url,
       deployment_id = excluded.deployment_id,
       deployment_count = excluded.deployment_count,
       target = excluded.target,
       status = excluded.status,
       status_message = excluded.status_message,
       reachable_at = excluded.reachable_at,
       provider_metadata_json = excluded.provider_metadata_json,
       updated_at = excluded.updated_at`,
  ).run(
    next.id,
    next.projectId,
    next.fileName,
    next.providerId,
    next.url,
    next.deploymentId,
    next.deploymentCount,
    next.target,
    next.status,
    next.statusMessage,
    next.reachableAt,
    providerMetadataJson,
    next.createdAt,
    next.updatedAt,
  );
  return getDeployment(db, next.projectId, next.fileName, next.providerId);
}

function normalizeDeployment(row: DbRow) {
  const providerMetadata = parseJsonOrUndef(row.providerMetadataJson);
  const normalizedProviderMetadata =
    providerMetadata && typeof providerMetadata === 'object' && !Array.isArray(providerMetadata)
      ? providerMetadata
      : undefined;
  return {
    id: row.id,
    projectId: row.projectId,
    fileName: row.fileName,
    providerId: row.providerId,
    url: row.url,
    deploymentId: row.deploymentId ?? undefined,
    deploymentCount: Number(row.deploymentCount ?? 1),
    target: 'preview',
    status: row.status || 'ready',
    statusMessage: row.statusMessage ?? undefined,
    reachableAt: row.reachableAt == null ? undefined : Number(row.reachableAt),
    cloudflarePages:
      normalizedProviderMetadata?.cloudflarePages &&
      typeof normalizedProviderMetadata.cloudflarePages === 'object' &&
      !Array.isArray(normalizedProviderMetadata.cloudflarePages)
        ? normalizedProviderMetadata.cloudflarePages
        : undefined,
    providerMetadata: normalizedProviderMetadata,
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
}

function stringifyJsonObjectOrNull(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return Object.keys(value).length > 0 ? JSON.stringify(value) : null;
}

// ---------- projects ----------

const PROJECT_COLS = `id, user_id AS userId, name, skill_id AS skillId,
  design_system_id AS designSystemId,
  pending_prompt AS pendingPrompt,
  metadata_json AS metadataJson,
  tags AS tagsJson,
  folder_id AS folderId,
  created_at AS createdAt,
  updated_at AS updatedAt`;

export function listProjects(db: SqliteDb, userId: string) {
  const rows = db
    .prepare(
      `SELECT ${PROJECT_COLS}
         FROM projects
        WHERE user_id = ? AND deleted_at IS NULL
        ORDER BY updated_at DESC`,
    )
    .all(userId) as DbRow[];
  return rows.map(normalizeProject);
}

export function listLatestProjectRunStatuses(db: SqliteDb, userId: string) {
  const rows = db
    .prepare(
      `SELECT c.project_id AS projectId,
              m.run_id AS runId,
              m.run_status AS status,
              COALESCE(m.ended_at, m.started_at, m.created_at) AS updatedAt
         FROM messages m
         JOIN conversations c ON c.id = m.conversation_id
         JOIN projects p ON p.id = c.project_id
        WHERE p.user_id = ?
          AND m.run_status IS NOT NULL
        ORDER BY updatedAt DESC`,
    )
    .all(userId) as DbRow[];
  const latestByProject = new Map<string, DbRow>();
  for (const row of rows) {
    if (!latestByProject.has(row.projectId)) {
      latestByProject.set(row.projectId, {
        value: normalizeProjectRunStatus(row.status),
        updatedAt: Number(row.updatedAt),
        runId: row.runId ?? undefined,
      });
    }
  }
  return latestByProject;
}

export function listProjectsAwaitingInput(db: SqliteDb, userId: string) {
  const rows = db
    .prepare(
      `SELECT latest.projectId
         FROM (
           SELECT c.project_id AS projectId,
                  m.conversation_id AS conversationId,
                  m.created_at AS createdAt,
                  m.position AS position,
                  ROW_NUMBER() OVER (
                    PARTITION BY c.project_id
                    ORDER BY m.created_at DESC, m.position DESC
                  ) AS rowNum
             FROM messages m
             JOIN conversations c ON c.id = m.conversation_id
             JOIN projects p ON p.id = c.project_id
            WHERE p.user_id = ?
              AND m.role = 'assistant'
              AND LOWER(m.content) LIKE '%<question-form%'
         ) latest
        WHERE latest.rowNum = 1
          AND NOT EXISTS (
            SELECT 1
              FROM messages reply
             WHERE reply.conversation_id = latest.conversationId
               AND reply.role = 'user'
               AND (
                 reply.created_at > latest.createdAt
                 OR (reply.created_at = latest.createdAt AND reply.position > latest.position)
               )
          )`,
    )
    .all(userId) as DbRow[];
  return new Set((rows as DbRow[]).map((row: DbRow) => row.projectId));
}

export function getProject(db: SqliteDb, id: string, userId: string) {
  const row = db
    .prepare(`SELECT ${PROJECT_COLS} FROM projects WHERE id = ? AND user_id = ?`)
    .get(id, userId) as DbRow | undefined;
  return row ? normalizeProject(row) : null;
}

/** Internal daemon lookup for a server-scoped capability token whose project
 * id was minted by the authenticated run, not supplied by the client. */
export function getProjectOwnerId(db: SqliteDb, id: string): string | null {
  const row = db.prepare(`SELECT user_id AS userId FROM projects WHERE id = ?`).get(id) as { userId?: unknown } | undefined;
  return typeof row?.userId === 'string' && row.userId ? row.userId : null;
}

export function insertProject(db: SqliteDb, p: DbRow) {
  db.prepare(
    `INSERT INTO projects
       (id, user_id, name, skill_id, design_system_id, pending_prompt,
        metadata_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    p.id,
    p.userId,
    p.name,
    p.skillId ?? null,
    p.designSystemId ?? null,
    p.pendingPrompt ?? null,
    p.metadata ? JSON.stringify(p.metadata) : null,
    p.createdAt,
    p.updatedAt,
  );
  return getProject(db, p.id, p.userId);
}

export function updateProject(db: SqliteDb, id: string, userId: string, patch: DbRow) {
  const existing = getProject(db, id, userId);
  if (!existing) return null;
  const merged = {
    ...existing,
    ...patch,
    updatedAt: typeof patch.updatedAt === 'number' ? patch.updatedAt : Date.now(),
  };
  db.prepare(
    `UPDATE projects
        SET name = ?,
            skill_id = ?,
            design_system_id = ?,
            pending_prompt = ?,
            metadata_json = ?,
            updated_at = ?
      WHERE id = ? AND user_id = ?`,
  ).run(
    merged.name,
    merged.skillId ?? null,
    merged.designSystemId ?? null,
    merged.pendingPrompt ?? null,
    merged.metadata ? JSON.stringify(merged.metadata) : null,
    merged.updatedAt,
    id,
    userId,
  );
  return getProject(db, id, userId);
}

export function deleteProject(db: SqliteDb, id: string, userId: string) {
  const result = db.prepare(`DELETE FROM projects WHERE id = ? AND user_id = ?`).run(id, userId);
  return result.changes > 0;
}

export function archiveProject(db: SqliteDb, projectId: string, userId: string): number {
  const result = db.prepare(
    `UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
  ).run(Date.now(), Date.now(), projectId, userId);
  return result.changes;
}

export function restoreProject(db: SqliteDb, projectId: string, userId: string): number {
  const result = db.prepare(
    `UPDATE projects SET deleted_at = NULL, updated_at = ? WHERE id = ? AND user_id = ?`,
  ).run(Date.now(), projectId, userId);
  return result.changes;
}

export function permanentlyDeleteProject(db: SqliteDb, projectId: string, userId: string): number {
  // Delete all related data first (cascading deletes should handle most, but let's be explicit for safety)
  db.prepare(`DELETE FROM preview_comments WHERE project_id = ?`).run(projectId);
  db.prepare(`DELETE FROM tabs WHERE project_id = ?`).run(projectId);
  db.prepare(`DELETE FROM deployments WHERE project_id = ?`).run(projectId);
  db.prepare(`DELETE FROM routine_runs WHERE project_id = ?`).run(projectId);
  db.prepare(`DELETE FROM media_tasks WHERE project_id = ?`).run(projectId);
  db.prepare(`DELETE FROM critique_runs WHERE project_id = ?`).run(projectId);
  // Conversations and messages are deleted via CASCADE

  // Finally delete the project itself - only if it's archived (deleted_at is not null)
  const result = db.prepare(
    `DELETE FROM projects WHERE id = ? AND user_id = ? AND deleted_at IS NOT NULL`,
  ).run(projectId, userId);
  return result.changes;
}

export function listArchivedProjects(
  db: SqliteDb,
  userId: string,
  { limit = 50, offset = 0 }: { limit?: number; offset?: number } = {},
) {
  const totalRow = db.prepare(
    `SELECT COUNT(*) as count FROM projects WHERE user_id = ? AND deleted_at IS NOT NULL`,
  ).get(userId) as { count: number };

  const rows = db
    .prepare(
      `SELECT id, user_id AS userId, name, skill_id AS skillId, design_system_id AS designSystemId,
              pending_prompt AS pendingPrompt, metadata_json AS metadataJson, tags_json AS tagsJson,
              folder_id AS folderId, deleted_at AS deletedAt, created_at AS createdAt, updated_at AS updatedAt
         FROM projects
        WHERE user_id = ? AND deleted_at IS NOT NULL
        ORDER BY deleted_at DESC
        LIMIT ? OFFSET ?`,
    )
    .all(userId, limit, offset) as DbRow[];

  return {
    projects: rows.map(normalizeProject),
    total: totalRow.count,
  };
}

export function emptyRecycleBin(db: SqliteDb, userId: string): number {
  // Get all archived project IDs first
  const archivedProjects = db
    .prepare(`SELECT id FROM projects WHERE user_id = ? AND deleted_at IS NOT NULL`)
    .all(userId) as { id: string }[];

  for (const project of archivedProjects) {
    db.prepare(`DELETE FROM preview_comments WHERE project_id = ?`).run(project.id);
    db.prepare(`DELETE FROM tabs WHERE project_id = ?`).run(project.id);
    db.prepare(`DELETE FROM deployments WHERE project_id = ?`).run(project.id);
    db.prepare(`DELETE FROM routine_runs WHERE project_id = ?`).run(project.id);
    db.prepare(`DELETE FROM media_tasks WHERE project_id = ?`).run(project.id);
    db.prepare(`DELETE FROM critique_runs WHERE project_id = ?`).run(project.id);
  }

  // Delete all archived projects
  const result = db.prepare(
    `DELETE FROM projects WHERE user_id = ? AND deleted_at IS NOT NULL`,
  ).run(userId);

  return result.changes;
}

function normalizeProject(row: DbRow) {
  let metadata;
  if (row.metadataJson) {
    try {
      metadata = JSON.parse(row.metadataJson);
    } catch {
      metadata = undefined;
    }
  }
  let tags: string[] = [];
  if (row.tagsJson) {
    try {
      tags = JSON.parse(row.tagsJson);
    } catch {
      tags = [];
    }
  }
  const project = {
    id: row.id,
    userId: row.userId,
    name: row.name,
    skillId: row.skillId,
    designSystemId: row.designSystemId,
    pendingPrompt: row.pendingPrompt ?? undefined,
    metadata,
    tags,
    folderId: row.folderId ?? undefined,
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
  // Add deletedAt if present
  if (row.deletedAt != null) {
    return { ...project, deletedAt: Number(row.deletedAt) };
  }
  return project;
}

function normalizeProjectRunStatus(status: unknown) {
  if (status === 'starting') return 'running';
  if (status === 'cancelled') return 'canceled';
  if (
    status === 'queued' ||
    status === 'running' ||
    status === 'succeeded' ||
    status === 'failed' ||
    status === 'canceled'
  ) {
    return status;
  }
  return 'not_started';
}

// ---------- templates ----------

export function listTemplates(db: SqliteDb, userId: string) {
  return (db
    .prepare(
      `SELECT id, user_id AS userId, name, description, source_project_id AS sourceProjectId,
              files_json AS filesJson, created_at AS createdAt
         FROM templates
        WHERE user_id = ?
        ORDER BY created_at DESC`,
    )
    .all(userId) as DbRow[])
    .map(normalizeTemplate);
}

export function getTemplate(db: SqliteDb, id: string, userId: string) {
  const row = db
    .prepare(
      `SELECT id, user_id AS userId, name, description, source_project_id AS sourceProjectId,
              files_json AS filesJson, created_at AS createdAt
         FROM templates WHERE id = ? AND user_id = ?`,
    )
    .get(id, userId) as DbRow | undefined;
  return row ? normalizeTemplate(row) : null;
}

export function insertTemplate(db: SqliteDb, t: DbRow) {
  db.prepare(
    `INSERT INTO templates (id, user_id, name, description, source_project_id, files_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    t.id,
    t.userId,
    t.name,
    t.description ?? null,
    t.sourceProjectId ?? null,
    JSON.stringify(t.files ?? []),
    t.createdAt,
  );
  return getTemplate(db, t.id, t.userId);
}

export function deleteTemplate(db: SqliteDb, id: string, userId: string) {
  const result = db.prepare(`DELETE FROM templates WHERE id = ? AND user_id = ?`).run(id, userId);
  return result.changes > 0;
}

function normalizeTemplate(row: DbRow) {
  let files = [];
  try {
    files = JSON.parse(row.filesJson || '[]');
  } catch {
    files = [];
  }
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    description: row.description ?? undefined,
    sourceProjectId: row.sourceProjectId ?? undefined,
    files,
    createdAt: Number(row.createdAt),
  };
}

// ---------- conversations ----------

export function listConversations(db: SqliteDb, projectId: string) {
  return (db
    .prepare(
      `SELECT id, project_id AS projectId, title,
              created_at AS createdAt, updated_at AS updatedAt
         FROM conversations
        WHERE project_id = ?
        ORDER BY updated_at DESC`,
    )
    .all(projectId) as DbRow[])
    .map((r: DbRow) => ({
      id: r.id,
      projectId: r.projectId,
      title: r.title ?? null,
      createdAt: Number(r.createdAt),
      updatedAt: Number(r.updatedAt),
    }));
}

export function getConversation(db: SqliteDb, id: string) {
  const r = db
    .prepare(
      `SELECT id, project_id AS projectId, title,
              created_at AS createdAt, updated_at AS updatedAt
         FROM conversations WHERE id = ?`,
    )
    .get(id) as DbRow | undefined;
  if (!r) return null;
  return {
    id: r.id,
    projectId: r.projectId,
    title: r.title ?? null,
    createdAt: Number(r.createdAt),
    updatedAt: Number(r.updatedAt),
  };
}

export function insertConversation(db: SqliteDb, c: DbRow) {
  db.prepare(
    `INSERT INTO conversations
       (id, project_id, title, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(c.id, c.projectId, c.title ?? null, c.createdAt, c.updatedAt);
  return getConversation(db, c.id);
}

export function updateConversation(db: SqliteDb, id: string, patch: DbRow) {
  const existing = getConversation(db, id);
  if (!existing) return null;
  const merged = {
    ...existing,
    ...patch,
    updatedAt: typeof patch.updatedAt === 'number' ? patch.updatedAt : Date.now(),
  };
  db.prepare(
    `UPDATE conversations
        SET title = ?, updated_at = ? WHERE id = ?`,
  ).run(merged.title ?? null, merged.updatedAt, id);
  return getConversation(db, id);
}

export function deleteConversation(db: SqliteDb, id: string) {
  db.prepare(`DELETE FROM conversations WHERE id = ?`).run(id);
}

// ---------- messages ----------

export function listMessages(db: SqliteDb, conversationId: string) {
  return (db
    .prepare(
      `SELECT id, role, content, agent_id AS agentId, agent_name AS agentName,
              run_id AS runId, run_status AS runStatus,
              last_run_event_id AS lastRunEventId,
              events_json AS eventsJson,
              attachments_json AS attachmentsJson,
              comment_attachments_json AS commentAttachmentsJson,
              produced_files_json AS producedFilesJson,
              created_at AS createdAt, started_at AS startedAt, ended_at AS endedAt,
              position
         FROM messages
        WHERE conversation_id = ?
        ORDER BY position ASC`,
    )
    .all(conversationId) as DbRow[])
    .map(normalizeMessage);
}

export function upsertMessage(db: SqliteDb, conversationId: string, m: DbRow) {
  const existing = db
    .prepare(`SELECT position FROM messages WHERE id = ?`)
    .get(m.id) as DbRow | undefined;
  const now = Date.now();
  if (existing) {
    db.prepare(
      `UPDATE messages
          SET role = ?, content = ?, agent_id = ?, agent_name = ?,
              run_id = ?, run_status = ?, last_run_event_id = ?,
              events_json = ?, attachments_json = ?, comment_attachments_json = ?,
              produced_files_json = ?, started_at = ?, ended_at = ?
        WHERE id = ?`,
    ).run(
      m.role,
      m.content,
      m.agentId ?? null,
      m.agentName ?? null,
      m.runId ?? null,
      m.runStatus ?? null,
      m.lastRunEventId ?? null,
      m.events ? JSON.stringify(m.events) : null,
      m.attachments ? JSON.stringify(m.attachments) : null,
      m.commentAttachments ? JSON.stringify(m.commentAttachments) : null,
      m.producedFiles ? JSON.stringify(m.producedFiles) : null,
      m.startedAt ?? null,
      m.endedAt ?? null,
      m.id,
    );
  } else {
    const max = db
      .prepare(
        `SELECT COALESCE(MAX(position), -1) AS m FROM messages WHERE conversation_id = ?`,
      )
      .get(conversationId) as DbRow | undefined;
    const position = (max?.m ?? -1) + 1;
    // 17 values: id, conversation_id, role, content, agent_id, agent_name,
    // run_id, run_status, last_run_event_id, events_json, attachments_json,
    // comment_attachments_json, produced_files_json, started_at, ended_at,
    // position, created_at.
    db.prepare(
      `INSERT INTO messages
         (id, conversation_id, role, content, agent_id, agent_name,
          run_id, run_status, last_run_event_id, events_json,
          attachments_json, comment_attachments_json, produced_files_json,
          started_at, ended_at, position, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      m.id,
      conversationId,
      m.role,
      m.content,
      m.agentId ?? null,
      m.agentName ?? null,
      m.runId ?? null,
      m.runStatus ?? null,
      m.lastRunEventId ?? null,
      m.events ? JSON.stringify(m.events) : null,
      m.attachments ? JSON.stringify(m.attachments) : null,
      m.commentAttachments ? JSON.stringify(m.commentAttachments) : null,
      m.producedFiles ? JSON.stringify(m.producedFiles) : null,
      m.startedAt ?? null,
      m.endedAt ?? null,
      position,
      now,
    );
  }
  // Bump conversation activity so the sidebar's recency sort works.
  db.prepare(`UPDATE conversations SET updated_at = ? WHERE id = ?`).run(
    now,
    conversationId,
  );
  const row = db
    .prepare(
      `SELECT id, role, content, agent_id AS agentId, agent_name AS agentName,
              run_id AS runId, run_status AS runStatus,
              last_run_event_id AS lastRunEventId,
              events_json AS eventsJson,
              attachments_json AS attachmentsJson,
              comment_attachments_json AS commentAttachmentsJson,
              produced_files_json AS producedFilesJson,
              created_at AS createdAt, started_at AS startedAt, ended_at AS endedAt,
              position
         FROM messages WHERE id = ?`,
    )
    .get(m.id) as DbRow | undefined;
  return row ? normalizeMessage(row) : null;
}

export function deleteMessage(db: SqliteDb, id: string) {
  db.prepare(`DELETE FROM messages WHERE id = ?`).run(id);
}

// ---------- preview comments ----------

const PREVIEW_COMMENT_STATUSES = new Set([
  'open',
  'attached',
  'applying',
  'needs_review',
  'resolved',
  'failed',
]);

export function listPreviewComments(db: SqliteDb, projectId: string, conversationId: string) {
  return (db
    .prepare(
      `SELECT id, project_id AS projectId, conversation_id AS conversationId,
              file_path AS filePath, element_id AS elementId, selector, label,
              text, position_json AS positionJson, html_hint AS htmlHint,
              selection_kind AS selectionKind, member_count AS memberCount,
              pod_members_json AS podMembersJson,
              note, status, created_at AS createdAt, updated_at AS updatedAt
         FROM preview_comments
        WHERE project_id = ? AND conversation_id = ?
        ORDER BY updated_at DESC`,
    )
    .all(projectId, conversationId) as DbRow[])
    .map(normalizePreviewComment);
}

export function upsertPreviewComment(db: SqliteDb, projectId: string, conversationId: string, input: DbRow) {
  const target = input?.target ?? {};
  const note = typeof input?.note === 'string' ? input.note.trim() : '';
  if (!note) throw new Error('comment note required');
  const filePath = cleanRequiredString(target.filePath, 'filePath');
  const elementId = cleanRequiredString(target.elementId, 'elementId');
  const selector = cleanRequiredString(target.selector, 'selector');
  const label = cleanRequiredString(target.label, 'label');
  const text = typeof target.text === 'string' ? compactWhitespace(target.text).slice(0, 160) : '';
  const htmlHint = typeof target.htmlHint === 'string' ? compactWhitespace(target.htmlHint).slice(0, 180) : '';
  const position = normalizePosition(target.position);
  const selectionKind = target.selectionKind === 'pod' ? 'pod' : 'element';
  const podMembers = selectionKind === 'pod' ? normalizePodMembers(target.podMembers) : [];
  const memberCount = selectionKind === 'pod'
    ? (podMembers.length > 0
        ? podMembers.length
        : Number.isFinite(target.memberCount)
          ? Math.max(0, Math.round(target.memberCount))
          : 0)
    : 0;
  const now = Date.now();
  const existing = db
    .prepare(
      `SELECT id, created_at AS createdAt
         FROM preview_comments
        WHERE project_id = ? AND conversation_id = ? AND file_path = ? AND element_id = ?`,
    )
    .get(projectId, conversationId, filePath, elementId) as DbRow | undefined;
  const id = existing?.id ?? randomCommentId();
  const createdAt = existing?.createdAt ?? now;
  db.prepare(
    `INSERT INTO preview_comments
       (id, project_id, conversation_id, file_path, element_id, selector, label,
        text, position_json, html_hint, selection_kind, member_count, pod_members_json,
        note, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(project_id, conversation_id, file_path, element_id) DO UPDATE SET
       selector = excluded.selector,
       label = excluded.label,
       text = excluded.text,
       position_json = excluded.position_json,
       html_hint = excluded.html_hint,
       selection_kind = excluded.selection_kind,
       member_count = excluded.member_count,
       pod_members_json = excluded.pod_members_json,
       note = excluded.note,
       status = 'open',
       updated_at = excluded.updated_at`,
  ).run(
    id,
    projectId,
    conversationId,
    filePath,
    elementId,
    selector,
    label,
    text,
    JSON.stringify(position),
    htmlHint,
    selectionKind,
    selectionKind === 'pod' ? memberCount : null,
    selectionKind === 'pod' ? JSON.stringify(podMembers) : null,
    note,
    'open',
    createdAt,
    now,
  );
  return getPreviewComment(db, projectId, conversationId, id);
}

export function updatePreviewCommentStatus(db: SqliteDb, projectId: string, conversationId: string, id: string, status: string) {
  if (!PREVIEW_COMMENT_STATUSES.has(status)) throw new Error('invalid comment status');
  const now = Date.now();
  db.prepare(
    `UPDATE preview_comments
        SET status = ?, updated_at = ?
      WHERE id = ? AND project_id = ? AND conversation_id = ?`,
  ).run(status, now, id, projectId, conversationId);
  return getPreviewComment(db, projectId, conversationId, id);
}

export function deletePreviewComment(db: SqliteDb, projectId: string, conversationId: string, id: string) {
  const result = db
    .prepare(
      `DELETE FROM preview_comments
        WHERE id = ? AND project_id = ? AND conversation_id = ?`,
    )
    .run(id, projectId, conversationId);
  return result.changes > 0;
}

function getPreviewComment(db: SqliteDb, projectId: string, conversationId: string, id: string) {
  const row = db
    .prepare(
      `SELECT id, project_id AS projectId, conversation_id AS conversationId,
              file_path AS filePath, element_id AS elementId, selector, label,
              text, position_json AS positionJson, html_hint AS htmlHint,
              selection_kind AS selectionKind, member_count AS memberCount,
              pod_members_json AS podMembersJson,
              note, status, created_at AS createdAt, updated_at AS updatedAt
         FROM preview_comments
        WHERE id = ? AND project_id = ? AND conversation_id = ?`,
    )
    .get(id, projectId, conversationId) as DbRow | undefined;
  return row ? normalizePreviewComment(row) : null;
}

function normalizePreviewComment(row: DbRow) {
  const podMembers = parseJsonOrUndef(row.podMembersJson);
  const normalizedPodMembers = Array.isArray(podMembers) ? podMembers : undefined;
  return {
    id: row.id,
    projectId: row.projectId,
    conversationId: row.conversationId,
    filePath: row.filePath,
    elementId: row.elementId,
    selector: row.selector,
    label: row.label,
    text: row.text,
    position: parseJsonOrUndef(row.positionJson) ?? { x: 0, y: 0, width: 0, height: 0 },
    htmlHint: row.htmlHint,
    selectionKind: row.selectionKind === 'pod' ? 'pod' : 'element',
    memberCount:
      normalizedPodMembers && normalizedPodMembers.length > 0
        ? normalizedPodMembers.length
        : Number.isFinite(row.memberCount)
          ? row.memberCount
          : undefined,
    podMembers: normalizedPodMembers,
    note: row.note,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function cleanRequiredString(value: unknown, name: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${name} required`);
  return value.trim();
}

function normalizePodMembers(input: unknown) {
  if (!Array.isArray(input)) return [];
  return input
    .map((member) => {
      if (!member || typeof member !== 'object') return null;
      const elementId = cleanRequiredString(member.elementId, 'podMember.elementId');
      const selector = cleanRequiredString(member.selector, 'podMember.selector');
      const label = cleanRequiredString(member.label, 'podMember.label');
      return {
        elementId,
        selector,
        label,
        text:
          typeof member.text === 'string'
            ? compactWhitespace(member.text).slice(0, 160)
            : '',
        position: normalizePosition(member.position),
        htmlHint:
          typeof member.htmlHint === 'string'
            ? compactWhitespace(member.htmlHint).slice(0, 180)
            : '',
      };
    })
    .filter(Boolean);
}

function compactWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function normalizePosition(input: unknown) {
  const value: DbRow = input && typeof input === 'object' ? input as DbRow : {};
  return {
    x: finiteNumber(value.x),
    y: finiteNumber(value.y),
    width: finiteNumber(value.width),
    height: finiteNumber(value.height),
  };
}

function finiteNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 0;
}

function randomCommentId(): string {
  return `cmt_${randomUUID().slice(0, 8)}`;
}

function normalizeMessage(row: DbRow) {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    agentId: row.agentId ?? undefined,
    agentName: row.agentName ?? undefined,
    runId: row.runId ?? undefined,
    runStatus: row.runStatus ?? undefined,
    lastRunEventId: row.lastRunEventId ?? undefined,
    events: parseJsonArrayOrUndef(row.eventsJson),
    attachments: parseJsonOrUndef(row.attachmentsJson),
    commentAttachments: parseJsonOrUndef(row.commentAttachmentsJson),
    producedFiles: parseJsonOrUndef(row.producedFilesJson),
    createdAt: row.createdAt ?? undefined,
    startedAt: row.startedAt ?? undefined,
    endedAt: row.endedAt ?? undefined,
  };
}

function parseJsonOrUndef(s: unknown): any {
  if (typeof s !== 'string' || !s) return undefined;
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}

function parseJsonArrayOrUndef(s: unknown): any[] | undefined {
  const parsed = parseJsonOrUndef(s);
  return Array.isArray(parsed) ? parsed : undefined;
}

// ---------- routines ----------

const ROUTINE_COLS = `id, user_id AS userId, name, prompt,
  schedule_kind AS scheduleKind, schedule_value AS scheduleValue,
  schedule_json AS scheduleJson,
  project_mode AS projectMode, project_id AS projectId,
  skill_id AS skillId, agent_id AS agentId,
  enabled, created_at AS createdAt, updated_at AS updatedAt`;

const ROUTINE_RUN_COLS = `id, routine_id AS routineId, trigger, status,
  project_id AS projectId, conversation_id AS conversationId,
  agent_run_id AS agentRunId, started_at AS startedAt,
  completed_at AS completedAt, summary, error`;

export function listRoutines(db: SqliteDb, userId: string) {
  return (db
    .prepare(`SELECT ${ROUTINE_COLS} FROM routines WHERE user_id = ? ORDER BY created_at ASC`)
    .all(userId) as DbRow[])
    .map(normalizeRoutine);
}

export function getRoutine(db: SqliteDb, id: string, userId: string) {
  const r = db
    .prepare(`SELECT ${ROUTINE_COLS} FROM routines WHERE id = ? AND user_id = ?`)
    .get(id, userId) as DbRow | undefined;
  return r ? normalizeRoutine(r) : null;
}

export function insertRoutine(db: SqliteDb, r: DbRow) {
  db.prepare(
    `INSERT INTO routines
       (id, user_id, name, prompt, schedule_kind, schedule_value, schedule_json,
        project_mode, project_id, skill_id, agent_id, enabled,
        created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    r.id,
    r.userId,
    r.name,
    r.prompt,
    r.scheduleKind,
    r.scheduleValue,
    r.scheduleJson ?? null,
    r.projectMode,
    r.projectId ?? null,
    r.skillId ?? null,
    r.agentId ?? null,
    r.enabled ? 1 : 0,
    r.createdAt,
    r.updatedAt,
  );
  return getRoutine(db, r.id, r.userId);
}

export function updateRoutine(db: SqliteDb, id: string, userId: string, patch: DbRow) {
  const existing = getRoutine(db, id, userId);
  if (!existing) return null;
  const merged = {
    ...existing,
    ...patch,
    updatedAt: typeof patch.updatedAt === 'number' ? patch.updatedAt : Date.now(),
  };
  db.prepare(
    `UPDATE routines
        SET name = ?, prompt = ?,
            schedule_kind = ?, schedule_value = ?, schedule_json = ?,
            project_mode = ?, project_id = ?,
            skill_id = ?, agent_id = ?,
            enabled = ?, updated_at = ?
      WHERE id = ? AND user_id = ?`,
  ).run(
    merged.name,
    merged.prompt,
    merged.scheduleKind,
    merged.scheduleValue,
    merged.scheduleJson ?? null,
    merged.projectMode,
    merged.projectId ?? null,
    merged.skillId ?? null,
    merged.agentId ?? null,
    merged.enabled ? 1 : 0,
    merged.updatedAt,
    id,
    userId,
  );
  return getRoutine(db, id, userId);
}

export function deleteRoutine(db: SqliteDb, id: string, userId: string): boolean {
  const result = db.prepare(`DELETE FROM routines WHERE id = ? AND user_id = ?`).run(id, userId);
  return result.changes > 0;
}

function normalizeRoutine(row: DbRow) {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    prompt: row.prompt,
    scheduleKind: row.scheduleKind,
    scheduleValue: row.scheduleValue,
    scheduleJson: row.scheduleJson ?? null,
    projectMode: row.projectMode,
    projectId: row.projectId ?? null,
    skillId: row.skillId ?? null,
    agentId: row.agentId ?? null,
    enabled: Number(row.enabled) === 1,
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
}

export function listRoutineRuns(db: SqliteDb, routineId: string, limit = 20) {
  return (db
    .prepare(
      `SELECT ${ROUTINE_RUN_COLS}
         FROM routine_runs
        WHERE routine_id = ?
        ORDER BY started_at DESC
        LIMIT ?`,
    )
    .all(routineId, limit) as DbRow[])
    .map(normalizeRoutineRun);
}

export function getLatestRoutineRun(db: SqliteDb, routineId: string) {
  const r = db
    .prepare(
      `SELECT ${ROUTINE_RUN_COLS}
         FROM routine_runs
        WHERE routine_id = ?
        ORDER BY started_at DESC
        LIMIT 1`,
    )
    .get(routineId) as DbRow | undefined;
  return r ? normalizeRoutineRun(r) : null;
}

export function getRoutineRun(db: SqliteDb, id: string) {
  const r = db
    .prepare(`SELECT ${ROUTINE_RUN_COLS} FROM routine_runs WHERE id = ?`)
    .get(id) as DbRow | undefined;
  return r ? normalizeRoutineRun(r) : null;
}

export function insertRoutineRun(db: SqliteDb, r: DbRow) {
  db.prepare(
    `INSERT INTO routine_runs
       (id, routine_id, trigger, status, project_id, conversation_id,
        agent_run_id, started_at, completed_at, summary, error)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    r.id,
    r.routineId,
    r.trigger,
    r.status,
    r.projectId,
    r.conversationId,
    r.agentRunId,
    r.startedAt,
    r.completedAt ?? null,
    r.summary ?? null,
    r.error ?? null,
  );
  return getRoutineRun(db, r.id);
}

export function updateRoutineRun(db: SqliteDb, id: string, patch: DbRow) {
  const existing = getRoutineRun(db, id);
  if (!existing) return null;
  const merged = {
    ...existing,
    ...patch,
  };
  db.prepare(
    `UPDATE routine_runs
        SET status = ?, completed_at = ?, summary = ?, error = ?
      WHERE id = ?`,
  ).run(
    merged.status,
    merged.completedAt ?? null,
    merged.summary ?? null,
    merged.error ?? null,
    id,
  );
  return getRoutineRun(db, id);
}

function normalizeRoutineRun(row: DbRow) {
  return {
    id: row.id,
    routineId: row.routineId,
    trigger: row.trigger,
    status: row.status,
    projectId: row.projectId,
    conversationId: row.conversationId,
    agentRunId: row.agentRunId,
    startedAt: Number(row.startedAt),
    completedAt: row.completedAt == null ? null : Number(row.completedAt),
    summary: row.summary ?? null,
    error: row.error ?? null,
  };
}

// ---------- tabs ----------

export function listTabs(db: SqliteDb, projectId: string) {
  const rows = db
    .prepare(
      `SELECT id, name, position, is_active AS isActive
         FROM tabs WHERE project_id = ? ORDER BY position ASC`,
    )
    .all(projectId) as DbRow[];
  const active = (rows as DbRow[]).find((r: DbRow) => r.isActive) ?? null;
  return {
    tabs: (rows as DbRow[]).map((r: DbRow) => r.name),
    active: active ? active.name : null,
  };
}

export function setTabs(db: SqliteDb, projectId: string, names: string[], activeName: string | null) {
  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM tabs WHERE project_id = ?`).run(projectId);
    const ins = db.prepare(
      `INSERT INTO tabs (id, project_id, name, position, is_active)
       VALUES (?, ?, ?, ?, ?)`,
    );
    names.forEach((name: string, i: number) => {
      ins.run(randomUUID(), projectId, name, i, name === activeName ? 1 : 0);
    });
  });
  tx();
  return listTabs(db, projectId);
}

// ---------- users ----------

export interface DbUser {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string | null;
  avatarUrl: string | null;
  inviteCode: string;
  pointsBalance: number;
  emailVerified: boolean;
  isAdmin: boolean;
  verificationToken: string | null;
  verificationTokenExpiresAt: number | null;
  resetToken: string | null;
  resetTokenExpiresAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface PublicUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  pointsBalance: number;
  emailVerified: boolean;
  isAdmin: boolean;
  inviteCode: string;
  createdAt: number;
}

export interface UserReferralRecord {
  id: string;
  inviteeName: string;
  createdAt: number;
}

function normalizeInviteCode(code: string): string {
  return code.trim().toUpperCase();
}

function generateInviteCodeCandidate(): string {
  return `TL${randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

function generateUniqueInviteCode(db: SqliteDb): string {
  for (let i = 0; i < 8; i++) {
    const code = generateInviteCodeCandidate();
    const exists = db.prepare(`SELECT 1 FROM users WHERE invite_code = ?`).get(code);
    if (!exists) return code;
  }
  throw new Error('failed to generate invite code');
}

function userSelectSql(where: string): string {
  return `SELECT id, email, password_hash AS passwordHash,
              display_name AS displayName, avatar_url AS avatarUrl,
              invite_code AS inviteCode,
              points_balance AS pointsBalance,
               email_verified AS emailVerified, is_admin AS isAdmin,
               verification_token AS verificationToken,
               verification_token_expires_at AS verificationTokenExpiresAt,
               reset_token AS resetToken,
              reset_token_expires_at AS resetTokenExpiresAt,
              created_at AS createdAt, updated_at AS updatedAt
       FROM users ${where}`;
}

export function getUserByEmail(db: SqliteDb, email: string): DbUser | null {
  const r = db
    .prepare(userSelectSql(`WHERE email = ?`))
    .get(email.toLowerCase().trim()) as DbRow | undefined;
  return r ? normalizeDbUser(r) : null;
}

export function getUserById(db: SqliteDb, id: string): DbUser | null {
  const r = db
    .prepare(userSelectSql(`WHERE id = ?`))
    .get(id) as DbRow | undefined;
  return r ? normalizeDbUser(r) : null;
}

export function getUserByVerificationToken(db: SqliteDb, token: string): DbUser | null {
  const r = db
    .prepare(userSelectSql(`WHERE verification_token = ?`))
    .get(token) as DbRow | undefined;
  return r ? normalizeDbUser(r) : null;
}

export function getUserByResetToken(db: SqliteDb, token: string): DbUser | null {
  const r = db
    .prepare(userSelectSql(`WHERE reset_token = ?`))
    .get(token) as DbRow | undefined;
  return r ? normalizeDbUser(r) : null;
}

export function getUserByInviteCode(db: SqliteDb, inviteCode: string): DbUser | null {
  const code = normalizeInviteCode(inviteCode);
  const r = db
    .prepare(userSelectSql(`WHERE invite_code = ?`))
    .get(code) as DbRow | undefined;
  return r ? normalizeDbUser(r) : null;
}

export function createUser(db: SqliteDb, user: {
  id?: string;
  email: string;
  passwordHash: string;
  displayName?: string;
  verificationToken?: string;
  verificationTokenExpiresAt?: number;
}): DbUser {
  const userId = user.id ?? randomUUID();
  const now = Date.now();
  const inviteCode = generateUniqueInviteCode(db);
  db.prepare(
    `INSERT INTO users (id, email, password_hash, display_name, invite_code,
     points_balance, email_verified, verification_token, verification_token_expires_at,
     created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?)`,
  ).run(
    userId,
    user.email.toLowerCase().trim(),
    user.passwordHash,
    user.displayName ?? null,
    inviteCode,
    user.verificationToken ?? null,
    user.verificationTokenExpiresAt ?? null,
    now,
    now,
  );
  return getUserById(db, userId)!;
}

export function createUserReferral(db: SqliteDb, input: {
  inviterUserId: string;
  inviteeUserId: string;
  inviteCode: string;
}): void {
  db.prepare(
    `INSERT OR IGNORE INTO user_referrals
       (id, inviter_user_id, invitee_user_id, invite_code, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(
    `ref_${randomUUID().replace(/-/g, '').slice(0, 12)}`,
    input.inviterUserId,
    input.inviteeUserId,
    normalizeInviteCode(input.inviteCode),
    Date.now(),
  );
}

export function listUserReferrals(db: SqliteDb, userId: string, limit = 100, offset = 0): UserReferralRecord[] {
  return (db.prepare(
    `SELECT r.id,
            COALESCE(
              NULLIF(u.display_name, ''),
              CASE
                WHEN instr(u.email, '@') > 1 THEN substr(u.email, 1, instr(u.email, '@') - 1)
                ELSE '用户'
              END
            ) AS inviteeName,
            r.created_at AS createdAt
       FROM user_referrals r
       JOIN users u ON u.id = r.invitee_user_id
      WHERE r.inviter_user_id = ?
      ORDER BY r.created_at DESC
      LIMIT ? OFFSET ?`,
  ).all(userId, limit, offset) as DbRow[]).map((r) => ({
    id: r.id,
    inviteeName: String(r.inviteeName || '用户'),
    createdAt: Number(r.createdAt),
  }));
}

export function countUserReferrals(db: SqliteDb, userId: string): number {
  const result = db.prepare(
    `SELECT COUNT(*) AS count FROM user_referrals WHERE inviter_user_id = ?`,
  ).get(userId) as DbRow | undefined;
  return Number(result?.count ?? 0);
}

export function verifyUserEmail(db: SqliteDb, userId: string): void {
  const now = Date.now();
  db.prepare(
    `UPDATE users SET email_verified = 1, verification_token = NULL,
     verification_token_expires_at = NULL,
     updated_at = ? WHERE id = ?`,
  ).run(now, userId);
}

export function setUserVerificationToken(
  db: SqliteDb,
  userId: string,
  token: string,
  expiresAt: number,
): void {
  db.prepare(
    `UPDATE users SET verification_token = ?, verification_token_expires_at = ?,
     updated_at = ? WHERE id = ?`,
  ).run(token, expiresAt, Date.now(), userId);
}

export function setUserResetToken(db: SqliteDb, userId: string, token: string, expiresAt: number): void {
  const now = Date.now();
  db.prepare(
    `UPDATE users SET reset_token = ?, reset_token_expires_at = ?,
     updated_at = ? WHERE id = ?`,
  ).run(token, expiresAt, now, userId);
}

export function clearUserResetToken(db: SqliteDb, userId: string): void {
  const now = Date.now();
  db.prepare(
    `UPDATE users SET reset_token = NULL, reset_token_expires_at = NULL,
     updated_at = ? WHERE id = ?`,
  ).run(now, userId);
}

export function updateUserPassword(db: SqliteDb, userId: string, passwordHash: string): void {
  const now = Date.now();
  db.prepare(
    `UPDATE users SET password_hash = ?, reset_token = NULL,
     reset_token_expires_at = NULL, updated_at = ? WHERE id = ?`,
  ).run(passwordHash, now, userId);
}

export function updateUserProfile(db: SqliteDb, userId: string, patch: {
  displayName?: string | null;
  avatarUrl?: string | null;
}): void {
  const now = Date.now();
  const existing = getUserById(db, userId);
  if (!existing) return;
  db.prepare(
    `UPDATE users SET display_name = ?, avatar_url = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    patch.displayName ?? existing.displayName,
    patch.avatarUrl ?? existing.avatarUrl,
    now,
    userId,
  );
}

export function addPoints(db: SqliteDb, userId: string, amount: number, description: string, metadata?: Record<string, unknown>): void {
  const tx = db.transaction(() => {
    const user = getUserById(db, userId);
    if (!user) throw new Error('user not found');
    const newBalance = user.pointsBalance + amount;
    if (newBalance < 0) throw new Error('insufficient points');
    const now = Date.now();
    db.prepare(
      `UPDATE users SET points_balance = ?, updated_at = ? WHERE id = ?`,
    ).run(newBalance, now, userId);
    db.prepare(
      `INSERT INTO point_transactions
       (id, user_id, kind, amount, balance_after, description, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      `ptx_${randomUUID().slice(0, 8)}`,
      userId,
      amount >= 0 ? 'credit' : 'debit',
      amount,
      newBalance,
      description,
      metadata ? JSON.stringify(metadata) : null,
      now,
    );
  });
  tx();
}

export function deductPoints(db: SqliteDb, userId: string, amount: number, description: string, metadata?: Record<string, unknown>): boolean {
  const tx = db.transaction(() => {
    const user = getUserById(db, userId);
    if (!user) throw new Error('user not found');
    if (user.pointsBalance < amount) return false;
    const newBalance = user.pointsBalance - amount;
    const now = Date.now();
    db.prepare(
      `UPDATE users SET points_balance = ?, updated_at = ? WHERE id = ?`,
    ).run(newBalance, now, userId);
    db.prepare(
      `INSERT INTO point_transactions
       (id, user_id, kind, amount, balance_after, description, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      `ptx_${randomUUID().slice(0, 8)}`,
      userId,
      'debit',
      -amount,
      newBalance,
      description,
      metadata ? JSON.stringify(metadata) : null,
      now,
    );
  });
  tx();
  return true;
}

/**
 * Like `deductPoints` but also returns the transaction id. Used by the proxy
 * routes so they can pass `refTxId` when issuing a refund.
 * `deductPoints` (returns plain `boolean`) is kept for auth-routes.ts compatibility.
 */
export function consumePointsTracked(
  db: SqliteDb,
  userId: string,
  amount: number,
  description: string,
  metadata?: Record<string, unknown>,
): { ok: true; txId: string } | { ok: false } {
  if (amount <= 0) throw new Error('consume amount must be positive');
  const tx = db.transaction(() => {
    const user = getUserById(db, userId);
    if (!user) throw new Error('user not found');
    if (user.pointsBalance < amount) return { ok: false as const };
    const newBalance = user.pointsBalance - amount;
    const now = Date.now();
    db.prepare(
      `UPDATE users SET points_balance = ?, updated_at = ? WHERE id = ?`,
    ).run(newBalance, now, userId);
    const txId = `ptx_${randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO point_transactions
       (id, user_id, kind, amount, balance_after, description, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      txId, userId, 'consume', -amount, newBalance,
      description,
      metadata ? JSON.stringify(metadata) : null,
      now,
    );
    return { ok: true as const, txId };
  });
  return tx();
}

/**
 * Refund a previously-consumed transaction. Amount must be positive; the
 * `reason` is stored in the audit trail metadata so operators can explain
 * why a refund was issued (upstream_error / export_failed / manual_admin / …).
 */
export function refundPoints(
  db: SqliteDb,
  userId: string,
  amount: number,
  reason: string,
  metadata?: Record<string, unknown>,
): { txId: string; balance: number } {
  if (amount <= 0) throw new Error('refund amount must be positive');
  const tx = db.transaction(() => {
    const refTxId = typeof metadata?.refTxId === 'string' && metadata.refTxId.trim()
      ? metadata.refTxId.trim()
      : null;
    if (refTxId) {
      const consumed = db.prepare(
        `SELECT id FROM point_transactions
           WHERE id = ? AND user_id = ? AND kind = 'consume' AND amount = ?`,
      ).get(refTxId, userId, -amount);
      if (!consumed) throw new Error('refund reference must match a consumed transaction');
      const existing = db.prepare(
        `SELECT id, balance_after AS balanceAfter
           FROM point_transactions
          WHERE user_id = ? AND kind = 'refund'
            AND json_extract(metadata_json, '$.refTxId') = ?
          ORDER BY created_at ASC
          LIMIT 1`,
      ).get(userId, refTxId) as { id: string; balanceAfter: number } | undefined;
      if (existing) return { txId: existing.id, balance: Number(existing.balanceAfter) };
    }
    const user = getUserById(db, userId);
    if (!user) throw new Error('user not found');
    const newBalance = user.pointsBalance + amount;
    const now = Date.now();
    db.prepare(
      `UPDATE users SET points_balance = ?, updated_at = ? WHERE id = ?`,
    ).run(newBalance, now, userId);
    const txId = `rfx_${randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO point_transactions
       (id, user_id, kind, amount, balance_after, description, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      txId, userId, 'refund', amount, newBalance,
      `Refund: ${reason}`,
      metadata
        ? JSON.stringify({ reason, ...metadata })
        : JSON.stringify({ reason }),
      now,
    );
    return { txId, balance: newBalance };
  });
  return tx();
}

export type ReservationSettlement = {
  state: 'settled' | 'supplement_required';
  actualPoints: number;
  reservedPoints: number;
};

function parseReservationSettlement(metadataJson: string | null): ReservationSettlement | null {
  if (!metadataJson) return null;
  try {
    const metadata: unknown = JSON.parse(metadataJson);
    if (metadata === null || typeof metadata !== 'object') return null;
    const marker = (metadata as Record<string, unknown>).videoUsageSettlement;
    if (marker === null || typeof marker !== 'object') return null;
    const { state, actualPoints, reservedPoints } = marker as Record<string, unknown>;
    if ((state !== 'settled' && state !== 'supplement_required')
      || typeof actualPoints !== 'number' || typeof reservedPoints !== 'number'
      || !Number.isSafeInteger(actualPoints) || !Number.isSafeInteger(reservedPoints)
      || actualPoints <= 0 || reservedPoints <= 0) return null;
    return { state, actualPoints, reservedPoints };
  } catch {
    return null;
  }
}

/** Returns the durable settlement marker written onto the reservation ledger. */
export function getReservationSettlement(
  db: SqliteDb,
  userId: string,
  reservedTxId: string,
): ReservationSettlement | null {
  const row = db.prepare(
    `SELECT metadata_json AS metadataJson FROM point_transactions WHERE id = ? AND user_id = ? AND kind = 'consume'`,
  ).get(reservedTxId, userId) as { metadataJson: string | null } | undefined;
  return row ? parseReservationSettlement(row.metadataJson) : null;
}

/**
 * Settle a media reservation to an authoritative final point amount without
 * exposing a user-controlled refund route. The original consume ledger row
 * is the sole settlement authority, including exact-equal settlements where
 * no follow-up transaction should be fabricated.
 */
export function settleReservedPoints(
  db: SqliteDb,
  userId: string,
  reservedTxId: string,
  reservedPoints: number,
  actualPoints: number,
  metadata: Record<string, unknown>,
): { ok: true; settlementTxId?: string; settledPoints: number } | { ok: false; reason: 'insufficient_points' } {
  if (!Number.isSafeInteger(reservedPoints) || reservedPoints <= 0 || !Number.isSafeInteger(actualPoints) || actualPoints <= 0) {
    throw new Error('settlement points must be positive safe integers');
  }
  const tx = db.transaction(() => {
    const reservation = db.prepare(
      `SELECT id, metadata_json AS metadataJson FROM point_transactions WHERE id = ? AND user_id = ? AND kind = 'consume' AND amount = ?`,
    ).get(reservedTxId, userId, -reservedPoints) as { id: string; metadataJson: string | null } | undefined;
    if (!reservation) throw new Error('settlement reference must match its reservation');
    let reservationMetadata: Record<string, unknown> = {};
    try {
      const parsed: unknown = reservation.metadataJson ? JSON.parse(reservation.metadataJson) : {};
      if (parsed !== null && typeof parsed === 'object') reservationMetadata = parsed as Record<string, unknown>;
    } catch {
      throw new Error('reservation metadata is malformed');
    }
    const writeMarker = (state: ReservationSettlement['state']) => {
      const marker = { ...metadata, state, actualPoints, reservedPoints };
      db.prepare(`UPDATE point_transactions SET metadata_json = ? WHERE id = ? AND user_id = ?`).run(
        JSON.stringify({ ...reservationMetadata, videoUsageSettlement: marker }),
        reservedTxId,
        userId,
      );
    };
    const existingMarker = parseReservationSettlement(reservation.metadataJson);
    if (existingMarker) {
      if (existingMarker.reservedPoints !== reservedPoints || existingMarker.actualPoints !== actualPoints) {
        throw new Error('settlement retry conflicts with the recorded authoritative amount');
      }
      if (existingMarker.state === 'settled') {
        return { ok: true as const, settledPoints: existingMarker.actualPoints };
      }
      // A previous completion already wrote the authoritative amount but the
      // balance could not cover its supplement. Re-check inside this same
      // transaction so a recharge can settle exactly once without re-running
      // the provider or fabricating a second reservation.
      const delta = actualPoints - reservedPoints;
      if (delta <= 0) throw new Error('supplement-required settlement is inconsistent');
      const user = getUserById(db, userId);
      if (!user) throw new Error('user not found');
      if (user.pointsBalance < delta) {
        return { ok: false as const, reason: 'insufficient_points' as const };
      }
      const now = Date.now();
      const balance = user.pointsBalance - delta;
      const txId = `ptx_${randomUUID().slice(0, 8)}`;
      const settlementMetadata = JSON.stringify({ ...metadata, settlementForTxId: reservedTxId, reservedPoints, actualPoints, settlementState: 'settled' });
      db.prepare(`UPDATE users SET points_balance = ?, updated_at = ? WHERE id = ?`).run(balance, now, userId);
      db.prepare(
        `INSERT INTO point_transactions (id, user_id, kind, amount, balance_after, description, metadata_json, created_at)
         VALUES (?, ?, 'consume', ?, ?, ?, ?, ?)`,
      ).run(txId, userId, -delta, balance, 'Video usage settlement', settlementMetadata, now);
      writeMarker('settled');
      return { ok: true as const, settlementTxId: txId, settledPoints: actualPoints };
    }
    if (actualPoints === reservedPoints) {
      writeMarker('settled');
      return { ok: true as const, settledPoints: actualPoints };
    }
    const delta = Math.abs(actualPoints - reservedPoints);
    const user = getUserById(db, userId);
    if (!user) throw new Error('user not found');
    const now = Date.now();
    const settlementMetadata = JSON.stringify({ ...metadata, settlementForTxId: reservedTxId, reservedPoints, actualPoints, settlementState: 'settled' });
    if (actualPoints < reservedPoints) {
      const balance = user.pointsBalance + delta;
      const txId = `rfx_${randomUUID().slice(0, 8)}`;
      db.prepare(`UPDATE users SET points_balance = ?, updated_at = ? WHERE id = ?`).run(balance, now, userId);
      db.prepare(
        `INSERT INTO point_transactions (id, user_id, kind, amount, balance_after, description, metadata_json, created_at)
         VALUES (?, ?, 'refund', ?, ?, ?, ?, ?)`,
      ).run(txId, userId, delta, balance, 'Refund: video_usage_settlement', settlementMetadata, now);
      writeMarker('settled');
      return { ok: true as const, settlementTxId: txId, settledPoints: actualPoints };
    }
    if (user.pointsBalance < delta) {
      writeMarker('supplement_required');
      return { ok: false as const, reason: 'insufficient_points' as const };
    }
    const balance = user.pointsBalance - delta;
    const txId = `ptx_${randomUUID().slice(0, 8)}`;
    db.prepare(`UPDATE users SET points_balance = ?, updated_at = ? WHERE id = ?`).run(balance, now, userId);
    db.prepare(
      `INSERT INTO point_transactions (id, user_id, kind, amount, balance_after, description, metadata_json, created_at)
       VALUES (?, ?, 'consume', ?, ?, ?, ?, ?)`,
    ).run(txId, userId, -delta, balance, 'Video usage settlement', settlementMetadata, now);
    writeMarker('settled');
    return { ok: true as const, settlementTxId: txId, settledPoints: actualPoints };
  });
  return tx();
}

export function listPointTransactions(db: SqliteDb, userId: string, limit = 50, offset = 0): {
  id: string;
  kind: string;
  amount: number;
  balanceAfter: number;
  description: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: number;
}[] {
  return (db
    .prepare(
      `SELECT id, kind, amount, balance_after AS balanceAfter,
              description, metadata_json AS metadataJson, created_at AS createdAt
         FROM point_transactions
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?`,
    )
    .all(userId, limit, offset) as DbRow[])
    .map((r: DbRow) => ({
      id: r.id,
      kind: r.kind,
      amount: Number(r.amount),
      balanceAfter: Number(r.balanceAfter),
      description: r.description ?? null,
      metadata: parseJsonOrUndef(r.metadataJson) ?? null,
      createdAt: Number(r.createdAt),
    }));
}

export function createRechargeOrder(
  db: SqliteDb,
  userId: string,
  packageId: string,
  paymentMethod: string,
): { orderId: string; points: number; bonusPoints: number; priceCny: number } {
  const pkg = getPointPackage(db, packageId);
  if (!pkg || pkg.enabled !== 1) {
    throw new Error(`Point package not found or disabled: ${packageId}`);
  }
  const orderId = `order_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO recharge_orders
       (id, user_id, amount, payment_method, status,
        points, bonus_points, price_cny, exchange_rate, currency,
        created_at, updated_at)
     VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    orderId, userId, pkg.price_cny / 100, paymentMethod,
    pkg.points, pkg.bonus_points, pkg.price_cny, 10, 'CNY',
    now,
    now,
  );
  return {
    orderId,
    points: pkg.points,
    bonusPoints: pkg.bonus_points,
    priceCny: pkg.price_cny,
  };
}

export function addRechargePoints(db: SqliteDb, userId: string, amount: number, description: string, metadata?: Record<string, unknown>): void {
  const tx = db.transaction(() => {
    const user = getUserById(db, userId);
    if (!user) throw new Error('user not found');
    const newBalance = user.pointsBalance + amount;
    if (newBalance < 0) throw new Error('insufficient points');
    const now = Date.now();
    db.prepare(
      `UPDATE users SET points_balance = ?, updated_at = ? WHERE id = ?`,
    ).run(newBalance, now, userId);
    db.prepare(
      `INSERT INTO point_transactions
       (id, user_id, kind, amount, balance_after, description, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      `ptx_${randomUUID().slice(0, 8)}`,
      userId,
      'recharge',
      amount,
      newBalance,
      description,
      metadata ? JSON.stringify(metadata) : null,
      now,
    );
  });
  tx();
}

export function redeemCardKey(db: SqliteDb, userId: string, cardKey: string): { points: number } {
  const row = db.prepare(
    `SELECT id, points FROM card_keys WHERE card_key = ? AND used_by IS NULL`,
  ).get(cardKey) as DbRow | undefined;
  if (!row) {
    throw new Error('Invalid or already used card key');
  }
  const now = Date.now();
  db.prepare(
    `UPDATE card_keys SET used_by = ?, used_at = ? WHERE id = ?`,
  ).run(userId, now, row.id);
  addRechargePoints(db, userId, Number(row.points), `Card key redemption: ${cardKey}`, { cardKey, orderId: row.id });
  return { points: Number(row.points) };
}

function normalizeDbUser(r: DbRow): DbUser {
  return {
    id: r.id,
    email: r.email,
    passwordHash: r.passwordHash,
    displayName: r.displayName ?? null,
    avatarUrl: r.avatarUrl ?? null,
    inviteCode: String(r.inviteCode ?? ''),
    pointsBalance: Number(r.pointsBalance ?? 0),
    emailVerified: Boolean(r.emailVerified),
    isAdmin: Boolean(r.isAdmin),
    verificationToken: r.verificationToken ?? null,
    verificationTokenExpiresAt: r.verificationTokenExpiresAt == null ? null : Number(r.verificationTokenExpiresAt),
    resetToken: r.resetToken ?? null,
    resetTokenExpiresAt: r.resetTokenExpiresAt == null ? null : Number(r.resetTokenExpiresAt),
    createdAt: Number(r.createdAt),
    updatedAt: Number(r.updatedAt),
  };
}

export function toPublicUser(u: DbUser): PublicUser {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    avatarUrl: u.avatarUrl,
    pointsBalance: u.pointsBalance,
    emailVerified: u.emailVerified,
    isAdmin: u.isAdmin,
    inviteCode: u.inviteCode,
    createdAt: u.createdAt,
  };
}

// ---------- sessions ----------

export interface DbSession {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: number;
  createdAt: number;
  lastUsedAt: number;
  userAgent: string | null;
  ipAddress: string | null;
}

export function createSession(db: SqliteDb, session: {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: number;
  userAgent?: string;
  ipAddress?: string;
}): DbSession {
  const now = Date.now();
  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at,
     created_at, last_used_at, user_agent, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    session.id,
    session.userId,
    session.tokenHash,
    session.expiresAt,
    now,
    now,
    session.userAgent ?? null,
    session.ipAddress ?? null,
  );
  return getSessionById(db, session.id)!;
}

export function getSessionById(db: SqliteDb, id: string): DbSession | null {
  const r = db
    .prepare(`SELECT id, user_id AS userId, token_hash AS tokenHash,
              expires_at AS expiresAt, created_at AS createdAt,
              last_used_at AS lastUsedAt, user_agent AS userAgent,
              ip_address AS ipAddress
       FROM sessions WHERE id = ?`)
    .get(id) as DbRow | undefined;
  return r ? normalizeDbSession(r) : null;
}

export function getSessionByTokenHash(db: SqliteDb, tokenHash: string): DbSession | null {
  const r = db
    .prepare(`SELECT id, user_id AS userId, token_hash AS tokenHash,
              expires_at AS expiresAt, created_at AS createdAt,
              last_used_at AS lastUsedAt, user_agent AS userAgent,
              ip_address AS ipAddress
       FROM sessions WHERE token_hash = ?`)
    .get(tokenHash) as DbRow | undefined;
  return r ? normalizeDbSession(r) : null;
}

export function touchSession(db: SqliteDb, id: string): void {
  db.prepare(`UPDATE sessions SET last_used_at = ? WHERE id = ?`).run(Date.now(), id);
}

export function deleteSession(db: SqliteDb, id: string): void {
  db.prepare(`DELETE FROM sessions WHERE id = ?`).run(id);
}

export function deleteAllUserSessions(db: SqliteDb, userId: string): void {
  db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(userId);
}

export function deleteExpiredSessions(db: SqliteDb): number {
  const result = db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).run(Date.now());
  return result.changes;
}

function normalizeDbSession(r: DbRow): DbSession {
  return {
    id: r.id,
    userId: r.userId,
    tokenHash: r.tokenHash,
    expiresAt: Number(r.expiresAt),
    createdAt: Number(r.createdAt),
    lastUsedAt: Number(r.lastUsedAt),
    userAgent: r.userAgent ?? null,
    ipAddress: r.ipAddress ?? null,
  };
}

// ---------- admin ----------

export interface AdminUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  pointsBalance: number;
  emailVerified: boolean;
  isAdmin: boolean;
  createdAt: number;
  updatedAt: number;
}

export function listUsers(db: SqliteDb, options?: {
  search?: string;
  limit?: number;
  offset?: number;
}): { users: AdminUser[]; total: number } {
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 100);
  const offset = Math.max(options?.offset ?? 0, 0);
  const search = (options?.search ?? '').trim();

  let whereClause = '';
  let params: (string | number)[] = [];
  if (search) {
    whereClause = `WHERE email LIKE ? OR display_name LIKE ?`;
    const like = `%${search}%`;
    params = [like, like];
  }

  const countRow = db.prepare(
    `SELECT COUNT(*) AS count FROM users ${whereClause}`,
  ).get(...params) as DbRow;
  const total = Number(countRow.count);

  const rows = db.prepare(
    `SELECT id, email, display_name AS displayName, avatar_url AS avatarUrl,
            points_balance AS pointsBalance, email_verified AS emailVerified,
            is_admin AS isAdmin, created_at AS createdAt, updated_at AS updatedAt
       FROM users
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
  ).all(...params, limit, offset) as DbRow[];

  return {
    users: rows.map((r) => ({
      id: r.id,
      email: r.email,
      displayName: r.displayName ?? null,
      avatarUrl: r.avatarUrl ?? null,
      pointsBalance: Number(r.pointsBalance ?? 0),
      emailVerified: Boolean(r.emailVerified),
      isAdmin: Boolean(r.isAdmin),
      createdAt: Number(r.createdAt),
      updatedAt: Number(r.updatedAt),
    })),
    total,
  };
}

export function getAdminUserById(db: SqliteDb, id: string): AdminUser | null {
  const r = db
    .prepare(
      `SELECT id, email, display_name AS displayName, avatar_url AS avatarUrl,
              points_balance AS pointsBalance, email_verified AS emailVerified,
              is_admin AS isAdmin, created_at AS createdAt, updated_at AS updatedAt
         FROM users WHERE id = ?`,
    )
    .get(id) as DbRow | undefined;
  if (!r) return null;
  return {
    id: r.id,
    email: r.email,
    displayName: r.displayName ?? null,
    avatarUrl: r.avatarUrl ?? null,
    pointsBalance: Number(r.pointsBalance ?? 0),
    emailVerified: Boolean(r.emailVerified),
    isAdmin: Boolean(r.isAdmin),
    createdAt: Number(r.createdAt),
    updatedAt: Number(r.updatedAt),
  };
}

export interface AdminTransaction {
  id: string;
  userId: string;
  userEmail: string;
  kind: string;
  amount: number;
  balanceAfter: number;
  description: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: number;
}

export function listTransactions(db: SqliteDb, options?: {
  userId?: string;
  kind?: 'credit' | 'debit';
  limit?: number;
  offset?: number;
}): { transactions: AdminTransaction[]; total: number } {
  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 200);
  const offset = Math.max(options?.offset ?? 0, 0);

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (options?.userId) {
    conditions.push(`pt.user_id = ?`);
    params.push(options.userId);
  }
  if (options?.kind) {
    conditions.push(`pt.kind = ?`);
    params.push(options.kind);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRow = db.prepare(
    `SELECT COUNT(*) AS count FROM point_transactions pt ${whereClause}`,
  ).get(...params) as DbRow;
  const total = Number(countRow.count);

  const rows = db.prepare(
    `SELECT pt.id, pt.user_id AS userId, u.email AS userEmail,
            pt.kind, pt.amount, pt.balance_after AS balanceAfter,
            pt.description, pt.metadata_json AS metadataJson, pt.created_at AS createdAt
       FROM point_transactions pt
       JOIN users u ON u.id = pt.user_id
       ${whereClause}
       ORDER BY pt.created_at DESC
       LIMIT ? OFFSET ?`,
  ).all(...params, limit, offset) as DbRow[];

  return {
    transactions: rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      userEmail: r.userEmail,
      kind: r.kind,
      amount: Number(r.amount),
      balanceAfter: Number(r.balanceAfter),
      description: r.description ?? null,
      metadata: parseJsonOrUndef(r.metadataJson) ?? null,
      createdAt: Number(r.createdAt),
    })),
    total,
  };
}

export interface PaymentConfig {
  id: string;
  alipayAppId: string | null;
  alipayPrivateKey: string | null;
  alipayPublicKey: string | null;
  alipayEnabled: boolean;
  wechatMchId: string | null;
  wechatApiKey: string | null;
  wechatAppId: string | null;
  wechatEnabled: boolean;
  updatedAt: number;
}

export interface AiConfig {
  id: string;
  provider: 'openai' | 'anthropic' | 'azure' | 'google' | 'ollama';
  baseUrl: string | null;
  apiKey: string | null;
  model: string;
  costPerCall: number;
  enabled: boolean;
  updatedAt: number;
}

export interface CardKeyRow {
  id: string;
  cardKey: string;
  points: number;
  usedBy: string | null;
  usedAt: number | null;
  createdAt: number;
  userEmail?: string | null;
}

export function getPaymentConfig(db: SqliteDb): PaymentConfig | null {
  const row = db.prepare(
    `SELECT id, alipay_app_id AS alipayAppId, alipay_private_key AS alipayPrivateKey,
            alipay_public_key AS alipayPublicKey, alipay_enabled AS alipayEnabledInt,
            wechat_mch_id AS wechatMchId, wechat_api_key AS wechatApiKey,
            wechat_app_id AS wechatAppId, wechat_enabled AS wechatEnabledInt,
            updated_at AS updatedAt
       FROM payment_config LIMIT 1`,
  ).get() as (DbRow & { alipayEnabledInt: number; wechatEnabledInt: number }) | undefined;
  if (!row) return null;
  return {
    id: row.id,
    alipayAppId: row.alipayAppId ?? null,
    alipayPrivateKey: row.alipayPrivateKey ?? null,
    alipayPublicKey: row.alipayPublicKey ?? null,
    alipayEnabled: Boolean(row.alipayEnabledInt),
    wechatMchId: row.wechatMchId ?? null,
    wechatApiKey: row.wechatApiKey ?? null,
    wechatAppId: row.wechatAppId ?? null,
    wechatEnabled: Boolean(row.wechatEnabledInt),
    updatedAt: Number(row.updatedAt),
  };
}

export function upsertPaymentConfig(
  db: SqliteDb,
  patch: Partial<Omit<PaymentConfig, 'id' | 'updatedAt'>>,
): PaymentConfig {
  const existing = getPaymentConfig(db);
  const now = Date.now();
  if (existing) {
    db.prepare(
      `UPDATE payment_config SET
        alipay_app_id = ?, alipay_private_key = ?, alipay_public_key = ?, alipay_enabled = ?,
        wechat_mch_id = ?, wechat_api_key = ?, wechat_app_id = ?, wechat_enabled = ?,
        updated_at = ?
       WHERE id = ?`,
    ).run(
      patch.alipayAppId ?? existing.alipayAppId,
      patch.alipayPrivateKey ?? existing.alipayPrivateKey,
      patch.alipayPublicKey ?? existing.alipayPublicKey,
      (patch.alipayEnabled !== undefined ? (patch.alipayEnabled ? 1 : 0) : (existing.alipayEnabled ? 1 : 0)),
      patch.wechatMchId ?? existing.wechatMchId,
      patch.wechatApiKey ?? existing.wechatApiKey,
      patch.wechatAppId ?? existing.wechatAppId,
      (patch.wechatEnabled !== undefined ? (patch.wechatEnabled ? 1 : 0) : (existing.wechatEnabled ? 1 : 0)),
      now,
      existing.id,
    );
    return { ...existing, ...patch, updatedAt: now };
  } else {
    const id = `pcfg_${randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO payment_config
        (id, alipay_app_id, alipay_private_key, alipay_public_key, alipay_enabled,
         wechat_mch_id, wechat_api_key, wechat_app_id, wechat_enabled, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      patch.alipayAppId ?? null,
      patch.alipayPrivateKey ?? null,
      patch.alipayPublicKey ?? null,
      patch.alipayEnabled ? 1 : 0,
      patch.wechatMchId ?? null,
      patch.wechatApiKey ?? null,
      patch.wechatAppId ?? null,
      patch.wechatEnabled ? 1 : 0,
      now,
    );
    return {
      id,
      alipayAppId: patch.alipayAppId ?? null,
      alipayPrivateKey: patch.alipayPrivateKey ?? null,
      alipayPublicKey: patch.alipayPublicKey ?? null,
      alipayEnabled: Boolean(patch.alipayEnabled),
      wechatMchId: patch.wechatMchId ?? null,
      wechatApiKey: patch.wechatApiKey ?? null,
      wechatAppId: patch.wechatAppId ?? null,
      wechatEnabled: Boolean(patch.wechatEnabled),
      updatedAt: now,
    };
  }
}

export function getAiConfig(db: SqliteDb): AiConfig | null {
  const row = db.prepare(
    `SELECT id, provider, base_url AS baseUrl, api_key AS apiKey,
            model, cost_per_call AS costPerCall, enabled,
            updated_at AS updatedAt
       FROM ai_config LIMIT 1`,
  ).get() as (DbRow & { enabled: number }) | undefined;
  if (!row) return null;
  return {
    id: row.id,
    provider: (row.provider ?? 'openai') as AiConfig['provider'],
    baseUrl: row.baseUrl ?? null,
    apiKey: row.apiKey ?? null,
    model: row.model ?? 'qwen-plus',
    costPerCall: typeof row.costPerCall === 'number' ? row.costPerCall : 1,
    enabled: Boolean(row.enabled),
    updatedAt: Number(row.updatedAt),
  };
}

export function upsertAiConfig(
  db: SqliteDb,
  patch: Partial<Omit<AiConfig, 'id' | 'updatedAt'>>,
): AiConfig {
  const existing = getAiConfig(db);
  const now = Date.now();
  if (existing) {
    db.prepare(
      `UPDATE ai_config SET
        provider = ?, base_url = ?, api_key = ?, model = ?,
        cost_per_call = ?, enabled = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      patch.provider ?? existing.provider,
      patch.baseUrl !== undefined ? patch.baseUrl : existing.baseUrl,
      patch.apiKey !== undefined ? patch.apiKey : existing.apiKey,
      patch.model ?? existing.model,
      patch.costPerCall ?? existing.costPerCall,
      patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : (existing.enabled ? 1 : 0),
      now,
      existing.id,
    );
    return { ...existing, ...patch, updatedAt: now };
  } else {
    const id = `aicfg_${randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO ai_config
        (id, provider, base_url, api_key, model, cost_per_call, enabled, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      patch.provider ?? 'openai',
      patch.baseUrl ?? null,
      patch.apiKey ?? null,
      patch.model ?? 'qwen-plus',
      patch.costPerCall ?? 1,
      patch.enabled ? 1 : 0,
      now,
    );
    return {
      id,
      provider: patch.provider ?? 'openai',
      baseUrl: patch.baseUrl ?? null,
      apiKey: patch.apiKey ?? null,
      model: patch.model ?? 'qwen-plus',
      costPerCall: patch.costPerCall ?? 1,
      enabled: Boolean(patch.enabled),
      updatedAt: now,
    };
  }
}

export interface AdminCardKeyListOptions {
  used?: boolean;
  search?: string;
  limit: number;
  offset: number;
}

export interface AdminCardKeyListResult {
  cardKeys: CardKeyRow[];
  total: number;
  limit: number;
  offset: number;
}

export function listAdminCardKeys(db: SqliteDb, opts: AdminCardKeyListOptions): AdminCardKeyListResult {
  const { used, search, limit, offset } = opts;
  let sql: string;
  let countSql: string;
  let params: unknown[];
  let countParams: unknown[];

  if (search) {
    const like = `%${search}%`;
    if (used !== undefined) {
      const usedCond = used ? 'ck.used_by IS NOT NULL' : 'ck.used_by IS NULL';
      sql = `SELECT ck.id, ck.card_key AS cardKey, ck.points, ck.used_by AS usedBy,
              ck.used_at AS usedAt, ck.created_at AS createdAt, u.email AS userEmail
             FROM card_keys ck LEFT JOIN users u ON ck.used_by = u.id
             WHERE ${usedCond} AND ck.card_key LIKE ?
             ORDER BY ck.created_at DESC LIMIT ? OFFSET ?`;
      countSql = `SELECT COUNT(*) AS count FROM card_keys ck WHERE ${usedCond} AND ck.card_key LIKE ?`;
      countParams = [like];
      params = [like, limit, offset];
    } else {
      sql = `SELECT ck.id, ck.card_key AS cardKey, ck.points, ck.used_by AS usedBy,
              ck.used_at AS usedAt, ck.created_at AS createdAt, u.email AS userEmail
             FROM card_keys ck LEFT JOIN users u ON ck.used_by = u.id
             WHERE ck.card_key LIKE ?
             ORDER BY ck.created_at DESC LIMIT ? OFFSET ?`;
      countSql = `SELECT COUNT(*) AS count FROM card_keys ck WHERE ck.card_key LIKE ?`;
      countParams = [like];
      params = [like, limit, offset];
    }
  } else if (used !== undefined) {
    const usedCond = used ? 'ck.used_by IS NOT NULL' : 'ck.used_by IS NULL';
    sql = `SELECT ck.id, ck.card_key AS cardKey, ck.points, ck.used_by AS usedBy,
            ck.used_at AS usedAt, ck.created_at AS createdAt, u.email AS userEmail
           FROM card_keys ck LEFT JOIN users u ON ck.used_by = u.id
           WHERE ${usedCond}
           ORDER BY ck.created_at DESC LIMIT ? OFFSET ?`;
    countSql = `SELECT COUNT(*) AS count FROM card_keys ck WHERE ${usedCond}`;
    countParams = [];
    params = [limit, offset];
  } else {
    sql = `SELECT ck.id, ck.card_key AS cardKey, ck.points, ck.used_by AS usedBy,
            ck.used_at AS usedAt, ck.created_at AS createdAt, u.email AS userEmail
           FROM card_keys ck LEFT JOIN users u ON ck.used_by = u.id
           ORDER BY ck.created_at DESC LIMIT ? OFFSET ?`;
    countSql = `SELECT COUNT(*) AS count FROM card_keys ck`;
    countParams = [];
    params = [limit, offset];
  }

  const countRow = db.prepare(countSql).get(...countParams as Parameters<ReturnType<SqliteDb['prepare']>['get']>) as { count: number };
  const rows = db.prepare(sql).all(...params as Parameters<ReturnType<SqliteDb['prepare']>['all']>) as (DbRow & { userEmail?: string })[];
  return {
    cardKeys: rows.map((r) => ({
      id: r.id,
      cardKey: r.cardKey,
      points: Number(r.points),
      usedBy: r.usedBy ?? null,
      usedAt: r.usedAt ? Number(r.usedAt) : null,
      createdAt: Number(r.createdAt),
      userEmail: r.userEmail ?? null,
    })),
    total: countRow.count,
    limit,
    offset,
  };
}

export function createCardKey(db: SqliteDb, points: number): { cardKey: string; points: number } {
  const cardKey = `TL${randomUUID().replace(/-/g, '').toUpperCase().slice(0, 16)}`;
  const id = `ckey_${randomUUID().slice(0, 8)}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO card_keys (id, card_key, points, created_at) VALUES (?, ?, ?, ?)`,
  ).run(id, cardKey, points, now);
  return { cardKey, points };
}

export function deleteCardKey(db: SqliteDb, id: string): boolean {
  const row = db.prepare(`SELECT id FROM card_keys WHERE id = ?`).get(id);
  if (!row) return false;
  db.prepare(`DELETE FROM card_keys WHERE id = ?`).run(id);
  return true;
}

export function getRechargeOrderById(db: SqliteDb, orderId: string) {
  return db.prepare(
    `SELECT ro.id, ro.user_id AS userId, ro.amount, ro.payment_method AS paymentMethod,
            ro.status, ro.qr_code_url AS qrCodeUrl, ro.paid_at AS paidAt,
            ro.created_at AS createdAt, ro.updated_at AS updatedAt,
            ro.points, ro.bonus_points, ro.price_cny, ro.exchange_rate, ro.currency,
            ro.alipay_trade_no, ro.replayed_at, ro.replay_notes,
            u.email AS userEmail
       FROM recharge_orders ro
       LEFT JOIN users u ON ro.user_id = u.id
       WHERE ro.id = ?`,
  ).get(orderId);
}

export function updateRechargeOrderStatus(
  db: SqliteDb,
  orderId: string,
  status: string,
  qrCodeUrl?: string,
) {
  const now = Date.now();
  db.prepare(
    `UPDATE recharge_orders SET status = ?, qr_code_url = COALESCE(?, qr_code_url), paid_at = ?, updated_at = ? WHERE id = ?`,
  ).run(status, qrCodeUrl ?? null, status === 'paid' ? now : null, now, orderId);
}

export function listAdminRechargeOrders(
  db: SqliteDb,
  opts: { status?: string; userId?: string; limit: number; offset: number },
) {
  const { status, userId, limit, offset } = opts;
  let sql: string;
  let countSql: string;
  let params: unknown[];
  let countParams: unknown[];

  if (status && userId) {
    sql = `SELECT ro.id, ro.user_id AS userId, ro.amount, ro.payment_method AS paymentMethod,
            ro.status, ro.qr_code_url AS qrCodeUrl, ro.paid_at AS paidAt,
            ro.created_at AS createdAt, u.email AS userEmail
           FROM recharge_orders ro LEFT JOIN users u ON ro.user_id = u.id
           WHERE ro.status = ? AND ro.user_id = ?
           ORDER BY ro.created_at DESC LIMIT ? OFFSET ?`;
    countSql = `SELECT COUNT(*) AS count FROM recharge_orders ro WHERE ro.status = ? AND ro.user_id = ?`;
    countParams = [status, userId];
    params = [status, userId, limit, offset];
  } else if (status) {
    sql = `SELECT ro.id, ro.user_id AS userId, ro.amount, ro.payment_method AS paymentMethod,
            ro.status, ro.qr_code_url AS qrCodeUrl, ro.paid_at AS paidAt,
            ro.created_at AS createdAt, u.email AS userEmail
           FROM recharge_orders ro LEFT JOIN users u ON ro.user_id = u.id
           WHERE ro.status = ?
           ORDER BY ro.created_at DESC LIMIT ? OFFSET ?`;
    countSql = `SELECT COUNT(*) AS count FROM recharge_orders ro WHERE ro.status = ?`;
    countParams = [status];
    params = [status, limit, offset];
  } else if (userId) {
    sql = `SELECT ro.id, ro.user_id AS userId, ro.amount, ro.payment_method AS paymentMethod,
            ro.status, ro.qr_code_url AS qrCodeUrl, ro.paid_at AS paidAt,
            ro.created_at AS createdAt, u.email AS userEmail
           FROM recharge_orders ro LEFT JOIN users u ON ro.user_id = u.id
           WHERE ro.user_id = ?
           ORDER BY ro.created_at DESC LIMIT ? OFFSET ?`;
    countSql = `SELECT COUNT(*) AS count FROM recharge_orders ro WHERE ro.user_id = ?`;
    countParams = [userId];
    params = [userId, limit, offset];
  } else {
    sql = `SELECT ro.id, ro.user_id AS userId, ro.amount, ro.payment_method AS paymentMethod,
            ro.status, ro.qr_code_url AS qrCodeUrl, ro.paid_at AS paidAt,
            ro.created_at AS createdAt, u.email AS userEmail
           FROM recharge_orders ro LEFT JOIN users u ON ro.user_id = u.id
           ORDER BY ro.created_at DESC LIMIT ? OFFSET ?`;
    countSql = `SELECT COUNT(*) AS count FROM recharge_orders ro`;
    countParams = [];
    params = [limit, offset];
  }

  const countRow = db.prepare(countSql).get(...countParams as Parameters<ReturnType<SqliteDb['prepare']>['get']>) as { count: number };
  const rows = db.prepare(sql).all(...params as Parameters<ReturnType<SqliteDb['prepare']>['all']>);
  return { orders: rows, total: countRow.count };
}

export function markOrderAndCreditPoints(
  db: SqliteDb,
  orderId: string,
  alipayTradeNo?: string,
): void {
  const tx = db.transaction(() => {
    // Atomic conditional update: only flip pending → paid. If another process
    // already flipped it, this UPDATE affects 0 rows and we bail before crediting.
    const now = Date.now();
    const updateResult = db.prepare(
      `UPDATE recharge_orders
       SET status = 'paid',
           alipay_trade_no = COALESCE(?, alipay_trade_no),
           paid_at = COALESCE(paid_at, ?),
           updated_at = ?
       WHERE id = ? AND status != 'paid'`,
    ).run(alipayTradeNo ?? null, now, now, orderId);

    if (updateResult.changes === 0) {
      // Either order doesn't exist or it was already paid by a concurrent webhook.
      return;
    }

    // Read the now-paid order to credit the correct points.
    const order = getRechargeOrderById(db, orderId) as
      | { userId: string; points: number; bonus_points: number }
      | undefined;
    if (!order) {
      throw new Error(`order disappeared after update: ${orderId}`);
    }
    const total = (order.points ?? 0) + (order.bonus_points ?? 0);
    addRechargePoints(
      db,
      order.userId,
      total,
      `Online recharge: ${orderId}`,
      { orderId, points: order.points, bonus_points: order.bonus_points, alipay_trade_no: alipayTradeNo },
    );
  });
  tx();
}

export function adminAddPoints(db: SqliteDb, userId: string, amount: number, description: string, metadata?: Record<string, unknown>): void {
  addPoints(db, userId, amount, description, metadata);
}

export function adminSetUserAdmin(db: SqliteDb, userId: string, isAdmin: boolean): boolean {
  const user = getUserById(db, userId);
  if (!user) return false;
  const now = Date.now();
  db.prepare(`UPDATE users SET is_admin = ?, updated_at = ? WHERE id = ?`).run(isAdmin ? 1 : 0, now, userId);
  return true;
}

// ---------- artifact_versions ----------

export interface ArtifactVersion {
  id: string;
  projectId: string;
  artifactId: string;
  versionNumber: number;
  source: 'comment-edit' | 'manual-edit';
  snapshotJson: string;
  createdAt: number;
  createdBy: string;
  comment?: string;
  branchId?: string;
}

const ARTIFACT_VERSION_COLS = `id, project_id AS projectId, artifact_id AS artifactId,
  version_number AS versionNumber, source, snapshot_json AS snapshotJson,
  created_at AS createdAt, created_by AS createdBy, comment, branch_id AS branchId`;

function normalizeArtifactVersion(row: DbRow): ArtifactVersion {
  return {
    id: row.id,
    projectId: row.projectId,
    artifactId: row.artifactId,
    versionNumber: Number(row.versionNumber),
    source: row.source as 'comment-edit' | 'manual-edit',
    snapshotJson: row.snapshotJson,
    createdAt: Number(row.createdAt),
    createdBy: row.createdBy,
    comment: row.comment ?? undefined,
    branchId: row.branchId ?? undefined,
  };
}

export function listArtifactVersions(db: SqliteDb, artifactId: string): ArtifactVersion[] {
  return (db
    .prepare(
      `SELECT ${ARTIFACT_VERSION_COLS}
         FROM artifact_versions
        WHERE artifact_id = ?
        ORDER BY version_number DESC`,
    )
    .all(artifactId) as DbRow[])
    .map(normalizeArtifactVersion);
}

export function getArtifactVersion(db: SqliteDb, id: string): ArtifactVersion | null {
  const row = db
    .prepare(`SELECT ${ARTIFACT_VERSION_COLS} FROM artifact_versions WHERE id = ?`)
    .get(id) as DbRow | undefined;
  return row ? normalizeArtifactVersion(row) : null;
}

export function getArtifactVersionByNumber(db: SqliteDb, artifactId: string, versionNumber: number): ArtifactVersion | null {
  const row = db
    .prepare(
      `SELECT ${ARTIFACT_VERSION_COLS}
         FROM artifact_versions
        WHERE artifact_id = ? AND version_number = ?`,
    )
    .get(artifactId, versionNumber) as DbRow | undefined;
  return row ? normalizeArtifactVersion(row) : null;
}

export function getLatestArtifactVersionNumber(db: SqliteDb, artifactId: string): number {
  const row = db
    .prepare(`SELECT MAX(version_number) AS maxVersion FROM artifact_versions WHERE artifact_id = ?`)
    .get(artifactId) as { maxVersion: number | null } | undefined;
  return row?.maxVersion ?? 0;
}

export function createArtifactVersion(db: SqliteDb, input: {
  projectId: string;
  artifactId: string;
  snapshotJson: string;
  source: 'comment-edit' | 'manual-edit';
  createdBy: string;
  comment?: string;
  branchId?: string;
}): ArtifactVersion {
  const id = `av_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  const versionNumber = getLatestArtifactVersionNumber(db, input.artifactId) + 1;
  db.prepare(
    `INSERT INTO artifact_versions
       (id, project_id, artifact_id, version_number, source, snapshot_json, created_at, created_by, comment, branch_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.projectId,
    input.artifactId,
    versionNumber,
    input.source,
    input.snapshotJson,
    now,
    input.createdBy,
    input.comment ?? null,
    input.branchId ?? null,
  );
  return getArtifactVersion(db, id)!;
}

export function getArtifactSnapshotByVersionId(db: SqliteDb, versionId: string): string | null {
  const row = db
    .prepare(`SELECT snapshot_json FROM artifact_versions WHERE id = ?`)
    .get(versionId) as { snapshot_json: string } | undefined;
  return row?.snapshot_json ?? null;
}

// This deliberately requires all three identifiers so a compensation path can
// only remove the version it just created for the current project artifact.
// It does not alter the artifact_versions schema or any existing version flow.
export function deleteArtifactVersionForProjectArtifact(db: SqliteDb, input: {
  id: string;
  projectId: string;
  artifactId: string;
}): boolean {
  const result = db
    .prepare(`DELETE FROM artifact_versions WHERE id = ? AND project_id = ? AND artifact_id = ?`)
    .run(input.id, input.projectId, input.artifactId);
  return result.changes > 0;
}

// ---------- artifact_branches ----------

export interface ArtifactBranch {
  id: string;
  artifactId: string;
  parentVersionId?: string;
  name: string;
  createdBy: string;
  createdAt: number;
  isActive: boolean;
}

const ARTIFACT_BRANCH_COLS = `id, artifact_id AS artifactId, parent_version_id AS parentVersionId,
  name, created_by AS createdBy, created_at AS createdAt, is_active AS isActive`;

function normalizeArtifactBranch(row: DbRow): ArtifactBranch {
  return {
    id: row.id,
    artifactId: row.artifactId,
    parentVersionId: row.parentVersionId ?? undefined,
    name: row.name,
    createdBy: row.createdBy,
    createdAt: Number(row.createdAt),
    isActive: Boolean(row.isActive),
  };
}

export function listArtifactBranches(db: SqliteDb, artifactId: string): ArtifactBranch[] {
  return (db
    .prepare(
      `SELECT ${ARTIFACT_BRANCH_COLS}
         FROM artifact_branches
        WHERE artifact_id = ? AND is_active = 1
        ORDER BY created_at DESC`,
    )
    .all(artifactId) as DbRow[])
    .map(normalizeArtifactBranch);
}

export function getArtifactBranch(db: SqliteDb, id: string): ArtifactBranch | null {
  const row = db
    .prepare(`SELECT ${ARTIFACT_BRANCH_COLS} FROM artifact_branches WHERE id = ?`)
    .get(id) as DbRow | undefined;
  return row ? normalizeArtifactBranch(row) : null;
}

export function getActiveArtifactBranch(db: SqliteDb, artifactId: string): ArtifactBranch | null {
  const row = db
    .prepare(`SELECT ${ARTIFACT_BRANCH_COLS} FROM artifact_branches WHERE artifact_id = ? AND is_active = 1 LIMIT 1`)
    .get(artifactId) as DbRow | undefined;
  return row ? normalizeArtifactBranch(row) : null;
}

export function createArtifactBranch(db: SqliteDb, input: {
  artifactId: string;
  parentVersionId?: string;
  name: string;
  createdBy: string;
}): ArtifactBranch {
  const id = `ab_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO artifact_branches
       (id, artifact_id, parent_version_id, name, created_by, created_at, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
  ).run(
    id,
    input.artifactId,
    input.parentVersionId ?? null,
    input.name,
    input.createdBy,
    now,
  );
  return getArtifactBranch(db, id)!;
}

export function updateArtifactBranch(db: SqliteDb, id: string, patch: {
  name?: string;
  isActive?: boolean;
}): ArtifactBranch | null {
  const existing = getArtifactBranch(db, id);
  if (!existing) return null;

  if (patch.isActive !== undefined && patch.isActive) {
    // Set all branches for this artifact to inactive first
    db.prepare(`UPDATE artifact_branches SET is_active = 0 WHERE artifact_id = ?`).run(existing.artifactId);
  }

  const name = patch.name ?? existing.name;
  const isActive = patch.isActive ?? existing.isActive;

  db.prepare(`UPDATE artifact_branches SET name = ?, is_active = ? WHERE id = ?`)
    .run(name, isActive ? 1 : 0, id);

  return getArtifactBranch(db, id);
}

export function deleteArtifactBranch(db: SqliteDb, id: string): boolean {
  // Soft delete - set is_active to 0
  const result = db.prepare(`UPDATE artifact_branches SET is_active = 0 WHERE id = ?`).run(id);
  return result.changes > 0;
}

export function getVersionsInBranch(db: SqliteDb, branchId: string): ArtifactVersion[] {
  return (db
    .prepare(
      `SELECT ${ARTIFACT_VERSION_COLS}
         FROM artifact_versions
        WHERE branch_id = ?
        ORDER BY version_number DESC`,
    )
    .all(branchId) as DbRow[])
    .map(normalizeArtifactVersion);
}

// Update createArtifactVersion to accept branchId
export function _createArtifactVersionWithBranch(db: SqliteDb, input: {
  projectId: string;
  artifactId: string;
  snapshotJson: string;
  source: 'comment-edit' | 'manual-edit';
  createdBy: string;
  comment?: string;
  branchId?: string;
}): ArtifactVersion {
  const id = `av_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  const versionNumber = getLatestArtifactVersionNumber(db, input.artifactId) + 1;
  db.prepare(
    `INSERT INTO artifact_versions
       (id, project_id, artifact_id, version_number, source, snapshot_json, created_at, created_by, comment, branch_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.projectId,
    input.artifactId,
    versionNumber,
    input.source,
    input.snapshotJson,
    now,
    input.createdBy,
    input.comment ?? null,
    input.branchId ?? null,
  );
  return getArtifactVersion(db, id)!;
}

// ---------- artifact_comments ----------

export interface ArtifactComment {
  id: string;
  artifactId: string;
  userId: string;
  content: string;
  positionX?: number;
  positionY?: number;
  resolved: boolean;
  createdAt: number;
}

export function listArtifactComments(db: SqliteDb, artifactId: string): ArtifactComment[] {
  return (db
    .prepare(
      `SELECT id, artifact_id AS artifactId, user_id AS userId, content,
              position_x AS positionX, position_y AS positionY,
              resolved, created_at AS createdAt
         FROM artifact_comments
        WHERE artifact_id = ?
        ORDER BY created_at DESC`,
    )
    .all(artifactId) as DbRow[])
    .map(normalizeArtifactComment);
}

export function getArtifactComment(db: SqliteDb, id: string): ArtifactComment | null {
  const row = db
    .prepare(
      `SELECT id, artifact_id AS artifactId, user_id AS userId, content,
              position_x AS positionX, position_y AS positionY,
              resolved, created_at AS createdAt
         FROM artifact_comments WHERE id = ?`,
    )
    .get(id) as DbRow | undefined;
  return row ? normalizeArtifactComment(row) : null;
}

export function createArtifactComment(db: SqliteDb, input: {
  artifactId: string;
  userId: string;
  content: string;
  positionX?: number;
  positionY?: number;
}): ArtifactComment {
  const id = `ac_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO artifact_comments
       (id, artifact_id, user_id, content, position_x, position_y, resolved, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(
    id,
    input.artifactId,
    input.userId,
    input.content,
    input.positionX ?? null,
    input.positionY ?? null,
    now,
  );
  return getArtifactComment(db, id)!;
}

export function resolveArtifactComment(db: SqliteDb, id: string, resolved: boolean): ArtifactComment | null {
  db.prepare(`UPDATE artifact_comments SET resolved = ? WHERE id = ?`).run(resolved ? 1 : 0, id);
  return getArtifactComment(db, id);
}

export function deleteArtifactComment(db: SqliteDb, id: string): boolean {
  const result = db.prepare(`DELETE FROM artifact_comments WHERE id = ?`).run(id);
  return result.changes > 0;
}

// ---------- artifact_ratings ----------

export interface ArtifactRating {
  id: string;
  artifactId: string;
  userId: string;
  rating: number;
  feedback?: string;
  createdAt: number;
}

export function getArtifactRating(db: SqliteDb, artifactId: string, userId: string): ArtifactRating | null {
  const row = db
    .prepare(
      `SELECT id, artifact_id AS artifactId, user_id AS userId, rating, feedback, created_at AS createdAt
         FROM artifact_ratings WHERE artifact_id = ? AND user_id = ?`,
    )
    .get(artifactId, userId) as DbRow | undefined;
  return row ? normalizeArtifactRating(row) : null;
}

export function upsertArtifactRating(db: SqliteDb, input: {
  artifactId: string;
  userId: string;
  rating: number;
  feedback?: string;
}): ArtifactRating {
  const id = `ar_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO artifact_ratings (id, artifact_id, user_id, rating, feedback, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(artifact_id, user_id) DO UPDATE SET
         rating = excluded.rating,
         feedback = excluded.feedback,
         created_at = excluded.created_at`,
  ).run(
    id,
    input.artifactId,
    input.userId,
    input.rating,
    input.feedback ?? null,
    now,
  );
  return getArtifactRating(db, input.artifactId, input.userId)!;
}

function normalizeArtifactRating(row: DbRow): ArtifactRating {
  return {
    id: row.id,
    artifactId: row.artifactId,
    userId: row.userId,
    rating: Number(row.rating),
    feedback: row.feedback ?? undefined,
    createdAt: Number(row.createdAt),
  };
}

function normalizeArtifactComment(row: DbRow): ArtifactComment {
  return {
    id: row.id,
    artifactId: row.artifactId,
    userId: row.userId,
    content: row.content,
    positionX: row.positionX ?? undefined,
    positionY: row.positionY ?? undefined,
    resolved: Boolean(row.resolved),
    createdAt: Number(row.createdAt),
  };
}

// ---------- account deletion & anonymization ----------

export interface UserExportedData {
  profile: {
    id: string;
    email: string;
    displayName: string | null;
    avatarUrl: string | null;
    pointsBalance: number;
    emailVerified: boolean;
    createdAt: number;
  };
  projects: ReturnType<typeof listProjects>;
  templates: ReturnType<typeof listTemplates>;
  conversations: Array<{
    id: string;
    projectId: string;
    title: string | null;
    createdAt: number;
    updatedAt: number;
  }>;
  pointTransactions: ReturnType<typeof listPointTransactions>;
  routines: ReturnType<typeof listRoutines>;
  exportedAt: number;
}

export function getUserExportedData(
  db: SqliteDb,
  userId: string,
  scope: 'all' | 'projects' | 'points',
): UserExportedData {
  const user = getUserById(db, userId);
  if (!user) throw new Error('User not found');

  const profile = {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    pointsBalance: user.pointsBalance,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
  };

  const exportedData: UserExportedData = {
    profile,
    projects: [],
    templates: [],
    conversations: [],
    pointTransactions: [],
    routines: [],
    exportedAt: Date.now(),
  };

  if (scope === 'all' || scope === 'projects') {
    exportedData.projects = listProjects(db, userId);
    exportedData.templates = listTemplates(db, userId);
    exportedData.routines = listRoutines(db, userId);

    // Get all conversations for user's projects
    const projects = exportedData.projects;
    for (const project of projects) {
      const convs = listConversations(db, project.id);
      exportedData.conversations.push(...convs);
    }
  }

  if (scope === 'all' || scope === 'points') {
    exportedData.pointTransactions = listPointTransactions(db, userId, 1000, 0);
  }

  return exportedData;
}

export function deleteUserAccount(db: SqliteDb, userId: string): void {
  const tx = db.transaction(() => {
    // Delete all user data - cascade will handle related records
    // Due to foreign keys with ON DELETE CASCADE:
    // - projects cascade deletes conversations, messages, preview_comments, deployments, tabs
    // - sessions are deleted directly
    // - export_jobs are deleted directly

    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM export_jobs WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM projects WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM templates WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM routines WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM recharge_orders WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM point_transactions WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM usage_quotas WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM usage_logs WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM notification_queue WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM skill_usage WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM skill_favorites WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM ds_usage WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM ds_favorites WHERE user_id = ?`).run(userId);

    // Finally delete the user
    db.prepare(`DELETE FROM users WHERE id = ?`).run(userId);
  });
  tx();
}

export function anonymizeUserAccount(db: SqliteDb, userId: string): void {
  const now = Date.now();
  const anonymousEmail = `deleted_${userId.slice(0, 8)}@anonymized.local`;
  const anonymousName = `User ${userId.slice(0, 8)}`;

  // Update user record with anonymized data
  db.prepare(`
    UPDATE users SET
      email = ?,
      display_name = ?,
      avatar_url = NULL,
      updated_at = ?
    WHERE id = ?
  `).run(anonymousEmail, anonymousName, now, userId);

  // Delete sessions
  db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(userId);

  // Keep projects, points, templates, routines but mark as anonymized
  // The anonymous email is stored, so user loses access to their account
  // but data remains for analytics/billing purposes
}

// ---------- skill_usage ----------

export interface SkillUsage {
  id: string;
  userId: string;
  skillId: string;
  projectId: string | null;
  usedAt: number;
}

export function recordSkillUsage(db: SqliteDb, userId: string, skillId: string, projectId?: string): SkillUsage {
  const id = `su_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO skill_usage (id, user_id, skill_id, project_id, used_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(id, userId, skillId, projectId ?? null, now);
  return { id, userId, skillId, projectId: projectId ?? null, usedAt: now };
}

export function getUserSkillUsage(db: SqliteDb, userId: string, limit = 50): SkillUsage[] {
  return (db.prepare(
    `SELECT id, user_id AS userId, skill_id AS skillId, project_id AS projectId, used_at AS usedAt
       FROM skill_usage
      WHERE user_id = ?
      ORDER BY used_at DESC
      LIMIT ?`,
  ).all(userId, limit) as DbRow[]).map((row) => ({
    id: row.id,
    userId: row.userId,
    skillId: row.skillId,
    projectId: row.projectId ?? null,
    usedAt: Number(row.usedAt),
  }));
}

// ---------- skill_favorites ----------

export interface SkillFavorite {
  id: string;
  userId: string;
  skillId: string;
  createdAt: number;
}

export function getUserSkillFavorites(db: SqliteDb, userId: string): string[] {
  const rows = db.prepare(
    `SELECT skill_id FROM skill_favorites WHERE user_id = ? ORDER BY created_at DESC`,
  ).all(userId) as DbRow[];
  return rows.map((r) => r.skill_id as string);
}

export function addSkillFavorite(db: SqliteDb, userId: string, skillId: string): SkillFavorite {
  const id = `sf_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(
    `INSERT OR IGNORE INTO skill_favorites (id, user_id, skill_id, created_at) VALUES (?, ?, ?, ?)`,
  ).run(id, userId, skillId, now);
  return { id, userId, skillId, createdAt: now };
}

export function removeSkillFavorite(db: SqliteDb, userId: string, skillId: string): boolean {
  const result = db.prepare(
    `DELETE FROM skill_favorites WHERE user_id = ? AND skill_id = ?`,
  ).run(userId, skillId);
  return result.changes > 0;
}

export function isSkillFavorited(db: SqliteDb, userId: string, skillId: string): boolean {
  const row = db.prepare(
    `SELECT 1 FROM skill_favorites WHERE user_id = ? AND skill_id = ?`,
  ).get(userId, skillId);
  return !!row;
}

export function getRecentSkills(db: SqliteDb, userId: string, limit = 50): string[] {
  const rows = db.prepare(
    `SELECT DISTINCT skill_id FROM skill_usage WHERE user_id = ? ORDER BY used_at DESC LIMIT ?`,
  ).all(userId, limit) as DbRow[];
  return rows.map((r) => r.skill_id as string);
}

// ---------- ds_usage ----------

export interface DsUsage {
  id: string;
  userId: string;
  designSystemId: string;
  projectId: string | null;
  usedAt: number;
}

export function recordDesignSystemUsage(db: SqliteDb, userId: string, designSystemId: string, projectId?: string): DsUsage {
  const id = `du_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO ds_usage (id, user_id, design_system_id, project_id, used_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(id, userId, designSystemId, projectId ?? null, now);
  return { id, userId, designSystemId, projectId: projectId ?? null, usedAt: now };
}

export function getUserDesignSystemUsage(db: SqliteDb, userId: string, limit = 50): DsUsage[] {
  return (db.prepare(
    `SELECT id, user_id AS userId, design_system_id AS designSystemId, project_id AS projectId, used_at AS usedAt
       FROM ds_usage
      WHERE user_id = ?
      ORDER BY used_at DESC
      LIMIT ?`,
  ).all(userId, limit) as DbRow[]).map((row) => ({
    id: row.id,
    userId: row.userId,
    designSystemId: row.designSystemId,
    projectId: row.projectId ?? null,
    usedAt: Number(row.usedAt),
  }));
}

// ---------- ds_favorites ----------

export interface DsFavorite {
  id: string;
  userId: string;
  dsId: string;
  createdAt: number;
}

export function getUserDSFavorites(db: SqliteDb, userId: string): string[] {
  const rows = db.prepare(
    `SELECT ds_id FROM ds_favorites WHERE user_id = ? ORDER BY created_at DESC`,
  ).all(userId) as DbRow[];
  return rows.map((r) => r.ds_id as string);
}

export function addDSFavorite(db: SqliteDb, userId: string, dsId: string): DsFavorite {
  const id = `df_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  db.prepare(
    `INSERT OR IGNORE INTO ds_favorites (id, user_id, ds_id, created_at) VALUES (?, ?, ?, ?)`,
  ).run(id, userId, dsId, now);
  return { id, userId, dsId, createdAt: now };
}

export function removeDSFavorite(db: SqliteDb, userId: string, dsId: string): boolean {
  const result = db.prepare(
    `DELETE FROM ds_favorites WHERE user_id = ? AND ds_id = ?`,
  ).run(userId, dsId);
  return result.changes > 0;
}

export function isDSFavorited(db: SqliteDb, userId: string, dsId: string): boolean {
  const row = db.prepare(
    `SELECT 1 FROM ds_favorites WHERE user_id = ? AND ds_id = ?`,
  ).get(userId, dsId);
  return !!row;
}

export function getRecentDesignSystems(db: SqliteDb, userId: string, limit = 50): string[] {
  const rows = db.prepare(
    `SELECT DISTINCT design_system_id FROM ds_usage WHERE user_id = ? ORDER BY used_at DESC LIMIT ?`,
  ).all(userId, limit) as DbRow[];
  return rows.map((r) => r.design_system_id as string);
}

// ============================================================
// Full-Text Search (FTS5) for Global Search
// ============================================================

export function initSearchIndex(db: SqliteDb): void {
  // Create FTS5 virtual tables for full-text search
  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS projects_fts USING fts5(
      project_id UNINDEXED,
      name,
      description,
      tags,
      content=''
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS templates_fts USING fts5(
      template_id UNINDEXED,
      name,
      description,
      category,
      content=''
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS skills_fts USING fts5(
      skill_id UNINDEXED,
      name,
      description,
      mode,
      tags,
      content=''
    );
  `);
}

export interface SearchResult {
  id: string;
  type: 'project' | 'template' | 'skill' | 'artifact';
  name: string;
  description?: string;
  thumbnail?: string;
  category?: string;
  tags?: string[];
  updatedAt?: number;
}

export interface SearchResponse {
  query: string;
  results: {
    projects: SearchResult[];
    templates: SearchResult[];
    skills: SearchResult[];
    artifacts: SearchResult[];
  };
  total: {
    projects: number;
    templates: number;
    skills: number;
    artifacts: number;
  };
  pagination: {
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

function escapeFtsQuery(query: string): string {
  // Escape special FTS5 characters and prepare for prefix search
  const escaped = query
    .replace(/['"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return escaped;
}

function highlightFtsMatch(text: string, terms: string[]): string {
  // Simple highlighting by wrapping matched terms
  let result = text;
  for (const term of terms) {
    if (!term) continue;
    const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    result = result.replace(regex, '**$1**');
  }
  return result;
}

export function searchProjects(db: SqliteDb, query: string, userId: string, limit = 20, offset = 0): SearchResult[] {
  const escaped = escapeFtsQuery(query);
  if (!escaped) return [];

  try {
    // Try FTS5 search first
    const rows = db.prepare(`
      SELECT p.id, p.name, p.description, p.metadata_json, p.tags_json, p.updated_at AS updatedAt,
             snippet(projects_fts, 1, '**', '**', '…', 32) AS snippet
        FROM projects_fts
        JOIN projects p ON p.id = projects_fts.project_id
       WHERE projects_fts MATCH ? AND p.user_id = ?
       ORDER BY rank
       LIMIT ? OFFSET ?
    `).all(`${escaped}*`, userId, limit, offset) as DbRow[];

    return rows.map((row) => ({
      id: row.id,
      type: 'project' as const,
      name: row.name,
      description: row.description ?? undefined,
      updatedAt: Number(row.updatedAt),
    }));
  } catch {
    // Fallback to LIKE-based search
    const likePattern = `%${escaped}%`;
    const rows = db.prepare(`
      SELECT id, name, description, metadata_json, tags_json, updated_at AS updatedAt
        FROM projects
       WHERE user_id = ?
         AND (name LIKE ? OR description LIKE ? OR tags_json LIKE ?)
       ORDER BY updated_at DESC
       LIMIT ? OFFSET ?
    `).all(userId, likePattern, likePattern, likePattern, limit, offset) as DbRow[];

    return rows.map((row) => ({
      id: row.id,
      type: 'project' as const,
      name: row.name,
      description: row.description ?? undefined,
      updatedAt: Number(row.updatedAt),
    }));
  }
}

export function searchTemplates(db: SqliteDb, query: string, userId: string, limit = 20, offset = 0): SearchResult[] {
  const escaped = escapeFtsQuery(query);
  if (!escaped) return [];

  try {
    const rows = db.prepare(`
      SELECT t.id, t.name, t.description, t.category,
             snippet(templates_fts, 1, '**', '**', '…', 32) AS snippet
        FROM templates_fts
        JOIN templates t ON t.id = templates_fts.template_id
       WHERE templates_fts MATCH ? AND t.user_id = ?
       ORDER BY rank
       LIMIT ? OFFSET ?
    `).all(`${escaped}*`, userId, limit, offset) as DbRow[];

    return rows.map((row) => ({
      id: row.id,
      type: 'template' as const,
      name: row.name,
      description: row.description ?? undefined,
      category: row.category ?? undefined,
    }));
  } catch {
    const likePattern = `%${escaped}%`;
    const rows = db.prepare(`
      SELECT id, name, description, category
        FROM templates
       WHERE user_id = ?
         AND (name LIKE ? OR description LIKE ? OR category LIKE ?)
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?
    `).all(userId, likePattern, likePattern, likePattern, limit, offset) as DbRow[];

    return rows.map((row) => ({
      id: row.id,
      type: 'template' as const,
      name: row.name,
      description: row.description ?? undefined,
      category: row.category ?? undefined,
    }));
  }
}

export function searchSkillsIndex(query: string, limit = 20, offset = 0): SearchResult[] {
  const escaped = escapeFtsQuery(query);
  if (!escaped) return [];

  // Skills are stored on disk, not in SQLite - return empty for now
  // This will be handled by the search route using the skills module
  return [];
}

export function rebuildSearchIndex(db: SqliteDb, userId: string): void {
  const tx = db.transaction(() => {
    // Clear existing FTS entries for this user
    db.prepare(`DELETE FROM projects_fts WHERE project_id IN (SELECT id FROM projects WHERE user_id = ?)`).run(userId);
    db.prepare(`DELETE FROM templates_fts WHERE template_id IN (SELECT id FROM templates WHERE user_id = ?)`).run(userId);

    // Rebuild projects index
    const projects = db.prepare(`
      SELECT p.id, p.name, p.description, p.tags_json
        FROM projects p
       WHERE p.user_id = ?
    `).all(userId) as DbRow[];

    for (const p of projects) {
      const tags = p.tags_json ? JSON.parse(p.tags_json as string) : [];
      const tagsStr = Array.isArray(tags) ? tags.join(' ') : '';
      db.prepare(`
        INSERT INTO projects_fts (project_id, name, description, tags)
        VALUES (?, ?, ?, ?)
      `).run(p.id, p.name ?? '', p.description ?? '', tagsStr);
    }

    // Rebuild templates index
    const templates = db.prepare(`
      SELECT t.id, t.name, t.description, t.category
        FROM templates t
       WHERE t.user_id = ?
    `).all(userId) as DbRow[];

    for (const t of templates) {
      db.prepare(`
        INSERT INTO templates_fts (template_id, name, description, category)
        VALUES (?, ?, ?, ?)
      `).run(t.id, t.name ?? '', t.description ?? '', t.category ?? '');
    }
  });

  tx();
}

export function indexProject(db: SqliteDb, projectId: string, name: string, description?: string, tags?: string[]): void {
  const tagsStr = Array.isArray(tags) ? tags.join(' ') : '';
  db.prepare(`
    INSERT OR REPLACE INTO projects_fts (project_id, name, description, tags)
    VALUES (?, ?, ?, ?)
  `).run(projectId, name ?? '', description ?? '', tagsStr);
}

export function indexTemplate(db: SqliteDb, templateId: string, name: string, description?: string, category?: string): void {
  db.prepare(`
    INSERT OR REPLACE INTO templates_fts (template_id, name, description, category)
    VALUES (?, ?, ?, ?)
  `).run(templateId, name ?? '', description ?? '', category ?? '');
}

export function removeFromIndex(db: SqliteDb, type: 'project' | 'template', id: string): void {
  if (type === 'project') {
    db.prepare(`DELETE FROM projects_fts WHERE project_id = ?`).run(id);
  } else {
    db.prepare(`DELETE FROM templates_fts WHERE template_id = ?`).run(id);
  }
}

// ---------- tutorials ----------

export interface Tutorial {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  durationSeconds: number;
  category: string;
  tags: string[];
  sortOrder: number;
  createdAt: number;
}

interface TutorialRow {
  id: string;
  title: string;
  description: string;
  video_url: string;
  thumbnail_url: string | null;
  duration_seconds: number;
  category: string;
  tags_json: string;
  sort_order: number;
  is_published: number;
  created_at: number;
  updated_at: number;
}

function normalizeTutorial(row: TutorialRow): Tutorial {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    videoUrl: row.video_url,
    thumbnailUrl: row.thumbnail_url ?? null,
    durationSeconds: row.duration_seconds,
    category: row.category,
    tags: JSON.parse(row.tags_json || '[]'),
    sortOrder: row.sort_order,
    createdAt: Number(row.created_at),
  };
}

export function listTutorials(
  db: SqliteDb,
  options?: { category?: string; search?: string; limit?: number },
): Tutorial[] {
  let sql = `SELECT * FROM tutorials WHERE is_published = 1`;
  const params: (string | number)[] = [];

  if (options?.category) {
    sql += ` AND category = ?`;
    params.push(options.category);
  }

  if (options?.search) {
    sql += ` AND (title LIKE ? OR description LIKE ?)`;
    const searchPattern = `%${options.search}%`;
    params.push(searchPattern, searchPattern);
  }

  sql += ` ORDER BY sort_order ASC`;

  if (options?.limit) {
    sql += ` LIMIT ?`;
    params.push(options.limit);
  }

  const rows = db.prepare(sql).all(...params) as TutorialRow[];
  return rows.map(normalizeTutorial);
}

export function getTutorial(db: SqliteDb, id: string): Tutorial | null {
  const row = db.prepare(`SELECT * FROM tutorials WHERE id = ? AND is_published = 1`).get(id) as TutorialRow | undefined;
  return row ? normalizeTutorial(row) : null;
}

export function listTutorialCategories(db: SqliteDb): string[] {
  const rows = db.prepare(
    `SELECT DISTINCT category FROM tutorials WHERE is_published = 1 ORDER BY category`,
  ).all() as { category: string }[];
  return rows.map((r) => r.category);
}

export function getRelatedTutorials(
  db: SqliteDb,
  excludeId: string,
  category: string,
  limit = 5,
): Tutorial[] {
  const rows = db.prepare(
    `SELECT * FROM tutorials
       WHERE id != ? AND category = ? AND is_published = 1
       ORDER BY sort_order ASC
       LIMIT ?`,
  ).all(excludeId, category, limit) as TutorialRow[];
  return rows.map(normalizeTutorial);
}

// Seed initial tutorial data
export function seedTutorialData(db: SqliteDb): void {
  const count = db.prepare(`SELECT COUNT(*) as cnt FROM tutorials`).get() as { cnt: number };
  if (count.cnt > 0) return;

  const now = Date.now();
  const tutorials = [
    // Getting Started
    {
      id: 'tut_getting_started_1',
      title: '欢迎使用淘龙',
      description: '了解淘龙平台的基本功能和学习路径，快速开始您的 AI 设计之旅。',
      video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      thumbnail_url: 'https://picsum.photos/seed/tut1/640/360',
      duration_seconds: 300,
      category: 'getting_started',
      tags_json: JSON.stringify(['入门', '新手', '介绍']),
      sort_order: 1,
    },
    {
      id: 'tut_getting_started_2',
      title: '创建您的第一个项目',
      description: '手把手教您如何在淘龙创建第一个设计项目，包括选择风格和输入提示词。',
      video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      thumbnail_url: 'https://picsum.photos/seed/tut2/640/360',
      duration_seconds: 420,
      category: 'getting_started',
      tags_json: JSON.stringify(['入门', '项目', '创建']),
      sort_order: 2,
    },
    {
      id: 'tut_getting_started_3',
      title: '账户注册与充值',
      description: '详细讲解淘龙账户的注册流程和积分充值方式，帮助您快速上手。',
      video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      thumbnail_url: 'https://picsum.photos/seed/tut3/640/360',
      duration_seconds: 360,
      category: 'getting_started',
      tags_json: JSON.stringify(['入门', '账户', '充值']),
      sort_order: 3,
    },
    // Skill Tutorials
    {
      id: 'tut_skills_1',
      title: 'UI 设计技能教程',
      description: '学习如何使用淘龙的 UI 设计技能，快速生成专业的用户界面设计稿。',
      video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      thumbnail_url: 'https://picsum.photos/seed/tut4/640/360',
      duration_seconds: 600,
      category: 'skills',
      tags_json: JSON.stringify(['技能', 'UI', '设计']),
      sort_order: 10,
    },
    {
      id: 'tut_skills_2',
      title: '图标生成技能教程',
      description: '使用 AI 技能快速生成各类设计图标，支持多种风格定制。',
      video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      thumbnail_url: 'https://picsum.photos/seed/tut5/640/360',
      duration_seconds: 480,
      category: 'skills',
      tags_json: JSON.stringify(['技能', '图标', 'AI']),
      sort_order: 11,
    },
    {
      id: 'tut_skills_3',
      title: '海报设计技能教程',
      description: '利用 AI 技能快速创建各类营销海报，支持自定义尺寸和风格。',
      video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      thumbnail_url: 'https://picsum.photos/seed/tut6/640/360',
      duration_seconds: 540,
      category: 'skills',
      tags_json: JSON.stringify(['技能', '海报', '营销']),
      sort_order: 12,
    },
    // Design Systems
    {
      id: 'tut_design_system_1',
      title: '设计系统入门',
      description: '了解淘龙的设计系统功能，学习如何应用和管理设计风格。',
      video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      thumbnail_url: 'https://picsum.photos/seed/tut7/640/360',
      duration_seconds: 720,
      category: 'design_systems',
      tags_json: JSON.stringify(['设计系统', '风格', '品牌']),
      sort_order: 20,
    },
    {
      id: 'tut_design_system_2',
      title: '自定义设计系统',
      description: '学习如何创建和配置自定义设计系统，打造独特的品牌视觉风格。',
      video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      thumbnail_url: 'https://picsum.photos/seed/tut8/640/360',
      duration_seconds: 660,
      category: 'design_systems',
      tags_json: JSON.stringify(['设计系统', '自定义', '品牌']),
      sort_order: 21,
    },
    // Export & Share
    {
      id: 'tut_export_1',
      title: '导出与分享设计稿',
      description: '掌握淘龙的设计稿导出功能，支持多种格式和分享方式。',
      video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      thumbnail_url: 'https://picsum.photos/seed/tut9/640/360',
      duration_seconds: 450,
      category: 'export_share',
      tags_json: JSON.stringify(['导出', '分享', '格式']),
      sort_order: 30,
    },
    // Tips & Tricks
    {
      id: 'tut_tips_1',
      title: '提示词编写技巧',
      description: '学习如何编写高效的 AI 提示词，获得更精准的设计结果。',
      video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      thumbnail_url: 'https://picsum.photos/seed/tut10/640/360',
      duration_seconds: 510,
      category: 'tips',
      tags_json: JSON.stringify(['技巧', '提示词', '优化']),
      sort_order: 40,
    },
    {
      id: 'tut_tips_2',
      title: '提升设计效率的快捷操作',
      description: '了解淘龙的快捷键和高效操作技巧，大幅提升您的工作效率。',
      video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
      thumbnail_url: 'https://picsum.photos/seed/tut11/640/360',
      duration_seconds: 390,
      category: 'tips',
      tags_json: JSON.stringify(['技巧', '效率', '快捷键']),
      sort_order: 41,
    },
  ];

  const insert = db.prepare(
    `INSERT INTO tutorials (id, title, description, video_url, thumbnail_url, duration_seconds, category, tags_json, sort_order, is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  );

  const insertMany = db.transaction((items: typeof tutorials) => {
    for (const t of items) {
      insert.run(t.id, t.title, t.description, t.video_url, t.thumbnail_url, t.duration_seconds, t.category, t.tags_json, t.sort_order, now, now);
    }
  });

  insertMany(tutorials);
  console.log(`[tutorials] Seeded ${tutorials.length} tutorial records`);
}

// ---------- user_skills ----------

export interface UserSkill {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  icon: string | null;
  category: string | null;
  tags: string[];
  prompts: {
    system: string;
    user: string;
    followUp: string[];
  };
  parameters: UserSkillParameter[];
  uiConfig: {
    preferredLayout?: string;
    colorTheme?: string;
  };
  isPublished: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface UserSkillParameter {
  name: string;
  type: 'text' | 'number' | 'select' | 'boolean';
  label: string;
  description?: string;
  defaultValue?: string | number | boolean;
  required?: boolean;
  options?: string[];
}

interface UserSkillRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  icon: string | null;
  category: string | null;
  tags_json: string;
  prompts_json: string;
  parameters_json: string;
  ui_config_json: string;
  is_published: number;
  created_at: number;
  updated_at: number;
}

function normalizeUserSkill(row: UserSkillRow): UserSkill {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description ?? null,
    icon: row.icon ?? null,
    category: row.category ?? null,
    tags: JSON.parse(row.tags_json || '[]'),
    prompts: JSON.parse(row.prompts_json || '{}'),
    parameters: JSON.parse(row.parameters_json || '[]'),
    uiConfig: JSON.parse(row.ui_config_json || '{}'),
    isPublished: Boolean(row.is_published),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export function createUserSkill(
  db: SqliteDb,
  input: {
    userId: string;
    name: string;
    description?: string;
    icon?: string;
    category?: string;
    tags?: string[];
    prompts?: UserSkill['prompts'];
    parameters?: UserSkillParameter[];
    uiConfig?: UserSkill['uiConfig'];
  },
): UserSkill {
  const id = `usk_${randomUUID().slice(0, 12)}`;
  const now = Date.now();
  const tagsJson = JSON.stringify(input.tags ?? []);
  const promptsJson = JSON.stringify(input.prompts ?? { system: '', user: '', followUp: [] });
  const parametersJson = JSON.stringify(input.parameters ?? []);
  const uiConfigJson = JSON.stringify(input.uiConfig ?? {});
  db.prepare(
    `INSERT INTO user_skills (id, user_id, name, description, icon, category, tags_json, prompts_json, parameters_json, ui_config_json, is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
  ).run(
    id,
    input.userId,
    input.name,
    input.description ?? null,
    input.icon ?? null,
    input.category ?? null,
    tagsJson,
    promptsJson,
    parametersJson,
    uiConfigJson,
    now,
    now,
  );
  return normalizeUserSkill(
    db.prepare(`SELECT * FROM user_skills WHERE id = ?`).get(id) as UserSkillRow,
  );
}

export function getUserSkill(db: SqliteDb, id: string, userId: string): UserSkill | null {
  const row = db.prepare(`SELECT * FROM user_skills WHERE id = ? AND user_id = ?`).get(id, userId) as UserSkillRow | undefined;
  return row ? normalizeUserSkill(row) : null;
}

export function listUserSkills(db: SqliteDb, userId: string): UserSkill[] {
  const rows = db.prepare(
    `SELECT * FROM user_skills WHERE user_id = ? ORDER BY created_at DESC`,
  ).all(userId) as UserSkillRow[];
  return rows.map(normalizeUserSkill);
}

export function updateUserSkill(
  db: SqliteDb,
  id: string,
  userId: string,
  patch: Partial<{
    name: string;
    description: string;
    icon: string;
    category: string;
    tags: string[];
    prompts: UserSkill['prompts'];
    parameters: UserSkillParameter[];
    uiConfig: UserSkill['uiConfig'];
  }>,
): UserSkill | null {
  const existing = db.prepare(`SELECT * FROM user_skills WHERE id = ? AND user_id = ?`).get(id, userId) as UserSkillRow | undefined;
  if (!existing) return null;
  const sets: string[] = [];
  const vals: unknown[] = [];
  if (patch.name !== undefined) { sets.push('name = ?'); vals.push(patch.name); }
  if (patch.description !== undefined) { sets.push('description = ?'); vals.push(patch.description); }
  if (patch.icon !== undefined) { sets.push('icon = ?'); vals.push(patch.icon); }
  if (patch.category !== undefined) { sets.push('category = ?'); vals.push(patch.category); }
  if (patch.tags !== undefined) { sets.push('tags_json = ?'); vals.push(JSON.stringify(patch.tags)); }
  if (patch.prompts !== undefined) { sets.push('prompts_json = ?'); vals.push(JSON.stringify(patch.prompts)); }
  if (patch.parameters !== undefined) { sets.push('parameters_json = ?'); vals.push(JSON.stringify(patch.parameters)); }
  if (patch.uiConfig !== undefined) { sets.push('ui_config_json = ?'); vals.push(JSON.stringify(patch.uiConfig)); }
  if (sets.length === 0) return normalizeUserSkill(existing);
  sets.push('updated_at = ?');
  vals.push(Date.now());
  vals.push(id, userId);
  db.prepare(`UPDATE user_skills SET ${sets.join(', ')} WHERE id = ? AND user_id = ?`).run(...vals);
  return normalizeUserSkill(
    db.prepare(`SELECT * FROM user_skills WHERE id = ?`).get(id) as UserSkillRow,
  );
}

export function deleteUserSkill(db: SqliteDb, id: string, userId: string): boolean {
  const result = db.prepare(`DELETE FROM user_skills WHERE id = ? AND user_id = ?`).run(id, userId);
  return result.changes > 0;
}

export function publishUserSkill(db: SqliteDb, id: string, userId: string): UserSkill | null {
  const existing = db.prepare(`SELECT * FROM user_skills WHERE id = ? AND user_id = ?`).get(id, userId) as UserSkillRow | undefined;
  if (!existing) return null;
  db.prepare(`UPDATE user_skills SET is_published = 1, updated_at = ? WHERE id = ? AND user_id = ?`).run(Date.now(), id, userId);
  return normalizeUserSkill(
    db.prepare(`SELECT * FROM user_skills WHERE id = ?`).get(id) as UserSkillRow,
  );
}

export function getPublicUserSkills(db: SqliteDb): UserSkill[] {
  const rows = db.prepare(`SELECT * FROM user_skills WHERE is_published = 1 ORDER BY created_at DESC`).all() as UserSkillRow[];
  return rows.map(normalizeUserSkill);
}

// ---------- showcase_submissions table ----------

export interface ShowcaseSubmission {
  id: string;
  userId: string;
  userName: string;
  projectId: string;
  artifactId: string | null;
  title: string;
  description: string;
  imageUrl: string | null;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: number;
  reviewedBy: string | null;
  reviewedAt: number | null;
  approvedAt: number | null;
}

function addShowcaseSubmissionsTable(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS showcase_submissions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      project_id TEXT NOT NULL,
      artifact_id TEXT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      submitted_at INTEGER NOT NULL,
      reviewed_by TEXT,
      reviewed_at INTEGER,
      approved_at INTEGER
    );

    CREATE INDEX IF NOT EXISTS idx_submissions_status ON showcase_submissions(status);
    CREATE INDEX IF NOT EXISTS idx_submissions_user ON showcase_submissions(user_id);
  `);
}

export interface CreateShowcaseSubmissionInput {
  userId: string;
  userName: string;
  projectId: string;
  artifactId?: string | null;
  title: string;
  description: string;
  imageUrl?: string | null;
}

export function createShowcaseSubmission(
  db: SqliteDb,
  input: CreateShowcaseSubmissionInput,
): ShowcaseSubmission {
  const id = randomUUID();
  const now = Date.now();
  db.prepare(`
    INSERT INTO showcase_submissions
      (id, user_id, user_name, project_id, artifact_id, title, description, image_url, status, submitted_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    id,
    input.userId,
    input.userName,
    input.projectId,
    input.artifactId ?? null,
    input.title,
    input.description,
    input.imageUrl ?? null,
    now,
  );
  return getShowcaseSubmission(db, id)!;
}

export function getShowcaseSubmission(db: SqliteDb, id: string): ShowcaseSubmission | null {
  const row = db.prepare(`SELECT * FROM showcase_submissions WHERE id = ?`).get(id) as DbRow | undefined;
  return row ? normalizeShowcaseSubmission(row) : null;
}

export function approveShowcaseSubmission(db: SqliteDb, id: string, reviewedBy: string): ShowcaseSubmission | null {
  const now = Date.now();
  db.prepare(`
    UPDATE showcase_submissions
    SET status = 'approved', reviewed_by = ?, reviewed_at = ?, approved_at = ?
    WHERE id = ?
  `).run(reviewedBy, now, now, id);
  return getShowcaseSubmission(db, id);
}

export function rejectShowcaseSubmission(db: SqliteDb, id: string, reviewedBy: string): ShowcaseSubmission | null {
  const now = Date.now();
  db.prepare(`
    UPDATE showcase_submissions
    SET status = 'rejected', reviewed_by = ?, reviewed_at = ?
    WHERE id = ?
  `).run(reviewedBy, now, id);
  return getShowcaseSubmission(db, id);
}

export interface ListShowcaseOptions {
  limit?: number;
  offset?: number;
}

export function listApprovedSubmissions(
  db: SqliteDb,
  opts: ListShowcaseOptions = {},
): ShowcaseSubmission[] {
  const limit = opts.limit ?? 20;
  const offset = opts.offset ?? 0;
  const rows = db.prepare(`
    SELECT * FROM showcase_submissions
    WHERE status = 'approved'
    ORDER BY approved_at DESC, submitted_at DESC
    LIMIT ? OFFSET ?
  `).all(limit, offset) as DbRow[];
  return rows.map(normalizeShowcaseSubmission);
}

export function listPendingSubmissions(db: SqliteDb): ShowcaseSubmission[] {
  const rows = db.prepare(`
    SELECT * FROM showcase_submissions
    WHERE status = 'pending'
    ORDER BY submitted_at ASC
  `).all() as DbRow[];
  return rows.map(normalizeShowcaseSubmission);
}

export function listUserSubmissions(db: SqliteDb, userId: string): ShowcaseSubmission[] {
  const rows = db.prepare(`
    SELECT * FROM showcase_submissions
    WHERE user_id = ?
    ORDER BY submitted_at DESC
  `).all(userId) as DbRow[];
  return rows.map(normalizeShowcaseSubmission);
}

function normalizeShowcaseSubmission(row: DbRow): ShowcaseSubmission {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    userName: row.user_name as string,
    projectId: row.project_id as string,
    artifactId: (row.artifact_id as string | null) ?? null,
    title: row.title as string,
    description: row.description as string,
    imageUrl: (row.image_url as string | null) ?? null,
    status: row.status as 'pending' | 'approved' | 'rejected',
    submittedAt: row.submitted_at as number,
    reviewedBy: (row.reviewed_by as string | null) ?? null,
    reviewedAt: (row.reviewed_at as number | null) ?? null,
    approvedAt: (row.approved_at as number | null) ?? null,
  };
}

// ── Testimonials ─────────────────────────────────────────────────────────────────

export interface Testimonial {
  id: string;
  authorName: string;
  authorTitle: string | null;
  authorCompany: string | null;
  authorAvatarUrl: string | null;
  quote: string;
  rating: number | null;
  isFeatured: boolean;
  sortOrder: number;
  isActive: boolean;
  createdAt: number;
}

export interface CompanyLogo {
  id: string;
  companyName: string;
  logoUrl: string;
  websiteUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

function migrateTestimonials(db: SqliteDb): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS testimonials (
      id TEXT PRIMARY KEY,
      author_name TEXT NOT NULL,
      author_title TEXT,
      author_company TEXT,
      author_avatar_url TEXT,
      quote TEXT NOT NULL,
      rating INTEGER,
      is_featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_testimonials_active
      ON testimonials(is_active, is_featured, sort_order);

    CREATE TABLE IF NOT EXISTS company_logos (
      id TEXT PRIMARY KEY,
      company_name TEXT NOT NULL,
      logo_url TEXT NOT NULL,
      website_url TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE INDEX IF NOT EXISTS idx_company_logos_active
      ON company_logos(is_active, sort_order);
  `);
}

function normalizeTestimonial(row: DbRow): Testimonial {
  return {
    id: row.id as string,
    authorName: row.author_name as string,
    authorTitle: (row.author_title as string | null) ?? null,
    authorCompany: (row.author_company as string | null) ?? null,
    authorAvatarUrl: (row.author_avatar_url as string | null) ?? null,
    quote: row.quote as string,
    rating: (row.rating as number | null) ?? null,
    isFeatured: Boolean(row.is_featured),
    sortOrder: row.sort_order as number,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at as number,
  };
}

function normalizeCompanyLogo(row: DbRow): CompanyLogo {
  return {
    id: row.id as string,
    companyName: row.company_name as string,
    logoUrl: row.logo_url as string,
    websiteUrl: (row.website_url as string | null) ?? null,
    sortOrder: row.sort_order as number,
    isActive: Boolean(row.is_active),
  };
}

export function listActiveTestimonials(db: SqliteDb): Testimonial[] {
  const rows = db.prepare(`
    SELECT * FROM testimonials
    WHERE is_active = 1
    ORDER BY is_featured DESC, sort_order ASC, created_at DESC
  `).all() as DbRow[];
  return rows.map(normalizeTestimonial);
}

export function listActiveCompanyLogos(db: SqliteDb): CompanyLogo[] {
  const rows = db.prepare(`
    SELECT * FROM company_logos
    WHERE is_active = 1
    ORDER BY sort_order ASC
  `).all() as DbRow[];
  return rows.map(normalizeCompanyLogo);
}

export function seedTestimonials(db: SqliteDb): void {
  const existing = db.prepare('SELECT COUNT(*) as count FROM testimonials').get() as { count: number };
  if (existing.count > 0) return;

  const sampleTestimonials = [
    {
      author_name: '张明',
      author_title: '产品设计师',
      author_company: '某科技公司',
      author_avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zm',
      quote: '这是我用过最方便的 AI 设计工具，30 秒就能出一个完整的落地页。',
      rating: 5,
      is_featured: 1,
      sort_order: 1,
    },
    {
      author_name: '李华',
      author_title: '创业者',
      author_company: 'XYZ Startup',
      author_avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=lh',
      quote: '省去了和设计师反复沟通的成本，直接出稿，质量还很高。',
      rating: 5,
      is_featured: 1,
      sort_order: 2,
    },
    {
      author_name: '王芳',
      author_title: '市场总监',
      author_company: '某电商平台',
      author_avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=wf',
      quote: '每次营销活动都要做海报，现在 AI 一键生成，效率提升 10 倍。',
      rating: 5,
      is_featured: 1,
      sort_order: 3,
    },
    {
      author_name: '陈伟',
      author_title: '独立开发者',
      author_company: '自由职业',
      author_avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=cw',
      quote: '终于不用为了一个简单的页面找设计师了，自己就能搞定。',
      rating: 4,
      is_featured: 0,
      sort_order: 4,
    },
    {
      author_name: '刘婷',
      author_title: '品牌经理',
      author_company: '某消费品公司',
      author_avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=lt',
      quote: '输出质量稳定，风格多样，满足我们不同的品牌调性需求。',
      rating: 5,
      is_featured: 0,
      sort_order: 5,
    },
    {
      author_name: '赵强',
      author_title: '内容运营',
      author_company: '某新媒体公司',
      author_avatar_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zq',
      quote: '社交媒体配图再也不发愁了，AI 生成的效果图比想象中还要好。',
      rating: 4,
      is_featured: 0,
      sort_order: 6,
    },
  ];

  const sampleLogos = [
    { company_name: '科技集团', logo_url: '/logos/tech-co.svg', website_url: null, sort_order: 1 },
    { company_name: '创新实验室', logo_url: '/logos/innovate-lab.svg', website_url: null, sort_order: 2 },
    { company_name: '未来科技', logo_url: '/logos/future-tech.svg', website_url: null, sort_order: 3 },
    { company_name: '云端数据', logo_url: '/logos/cloud-data.svg', website_url: null, sort_order: 4 },
    { company_name: '智能互联', logo_url: '/logos/smart-link.svg', website_url: null, sort_order: 5 },
    { company_name: '数字创意', logo_url: '/logos/digital-creative.svg', website_url: null, sort_order: 6 },
  ];

  const now = Date.now();
  const insertTestimonial = db.prepare(`
    INSERT INTO testimonials
      (id, author_name, author_title, author_company, author_avatar_url, quote, rating, is_featured, sort_order, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);
  const insertLogo = db.prepare(`
    INSERT INTO company_logos
      (id, company_name, logo_url, website_url, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
  `);

  for (const t of sampleTestimonials) {
    insertTestimonial.run(
      randomUUID(),
      t.author_name,
      t.author_title,
      t.author_company,
      t.author_avatar_url,
      t.quote,
      t.rating,
      t.is_featured,
      t.sort_order,
      now,
    );
  }

  for (const l of sampleLogos) {
    insertLogo.run(
      randomUUID(),
      l.company_name,
      l.logo_url,
      l.website_url,
      l.sort_order,
    );
  }
}
