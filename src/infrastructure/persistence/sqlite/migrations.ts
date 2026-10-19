// Schema of <data>/app.db, one step per version (plans/04-backend-architecture-and-tasks.md §1.3).
// A released step is never edited: change the schema by appending the next version.
// Never stored here: OAuth tokens, which account is active (always derived from ~/.claude), conversation text.
import type { Migration } from './sqlite-database.ts';

const V1_ACCOUNTS_AND_APP_STATE = `
CREATE TABLE accounts (
  id                TEXT PRIMARY KEY,
  vault_dir         TEXT NOT NULL,              -- "~/.claude-<id>" form, like accounts.json (home-independent)
  draft             INTEGER NOT NULL DEFAULT 0,
  account_uuid      TEXT,
  email             TEXT,
  display_name      TEXT,
  organization_name TEXT,
  subscription_type TEXT,
  rate_limit_tier   TEXT,
  position          INTEGER NOT NULL,           -- the "stored order" AccountRepository promises
  created_at        TEXT                        -- when it was saved; NULL for accounts older than app.db
);
CREATE UNIQUE INDEX accounts_saved_uuid ON accounts(account_uuid) WHERE draft = 0 AND account_uuid IS NOT NULL;

CREATE TABLE activations (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  at         TEXT NOT NULL,
  model      TEXT NOT NULL,
  reply      TEXT NOT NULL
);

CREATE TABLE usage_limit_readings (
  id          INTEGER PRIMARY KEY,
  account_id  TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  read_at     TEXT NOT NULL,
  kind        TEXT NOT NULL,
  scope       TEXT,
  label       TEXT NOT NULL,
  percent     REAL NOT NULL,
  resets_text TEXT,
  resets_at   TEXT
);
CREATE INDEX usage_limit_readings_by_account ON usage_limit_readings(account_id, read_at);

CREATE TABLE audit_events (
  id         INTEGER PRIMARY KEY,
  at         TEXT NOT NULL,
  pid        INTEGER NOT NULL,
  type       TEXT NOT NULL,
  account_id TEXT,                               -- no foreign key: the log outlives what it mentions
  project_id TEXT,
  payload    TEXT NOT NULL                       -- the DomainEvent as JSON (never a token)
);

CREATE TABLE app_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,                      -- JSON
  updated_at TEXT NOT NULL
);

CREATE TABLE memory_shares (
  path_key   TEXT PRIMARY KEY,                   -- pathKey(path): Windows-style comparison
  path       TEXT NOT NULL,
  enabled_at TEXT
);
`;

const V2_PROJECTS = `
CREATE TABLE projects (
  id         TEXT PRIMARY KEY,                   -- "p-" + 8 hex, never derived from the name
  name       TEXT NOT NULL,                      -- shown only, never part of a command line
  path       TEXT NOT NULL,                      -- folder as the owner chose it
  path_key   TEXT NOT NULL UNIQUE,               -- pathKey(path): one shortcut per folder
  color      TEXT NOT NULL,
  pinned     INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE launches (
  id          INTEGER PRIMARY KEY,
  project_id  TEXT REFERENCES projects(id) ON DELETE SET NULL,
  account_id  TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  session_id  TEXT NOT NULL,                     -- known up front: --session-id for new, --resume for the others
  mode        TEXT NOT NULL,                     -- new | continue | resume | fork
  cwd         TEXT NOT NULL,
  launched_at TEXT NOT NULL
);
CREATE INDEX launches_by_project ON launches(project_id, launched_at);
CREATE INDEX launches_by_session ON launches(session_id, launched_at);
`;

export const MIGRATIONS: readonly Migration[] = [
  { version: 1, name: 'accounts and app state', sql: V1_ACCOUNTS_AND_APP_STATE },
  { version: 2, name: 'projects and launches', sql: V2_PROJECTS },
];
