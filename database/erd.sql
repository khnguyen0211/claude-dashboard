-- Schema of app.db (Claude Account Dashboard). GENERATED from the migrations: do not edit, run `npm run db:erd`.
-- Source: src/infrastructure/persistence/sqlite/migrations.ts · Diagram: database/erd.html
-- Live file: %LOCALAPPDATA%\claude-account-dashboard\app.db (never in the repo; tokens are never stored).
-- Schema version: 7 (PRAGMA user_version)

-- ===== v1: accounts and app state =====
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

-- ===== v2: projects and launches =====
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

-- ===== v3: conversations index and marks =====
CREATE TABLE conversations (
  session_id         TEXT PRIMARY KEY,           -- = transcript file name (Claude Code refuses duplicate ids)
  file_path          TEXT NOT NULL,              -- changes when /cd moves the session
  home_cwd           TEXT,                       -- where Claude Code keeps it: started there or /cd moved it; resume opens there
  home_cwd_key       TEXT,                       -- pathKey(home_cwd): which project owns it (deepest)
  entrypoint         TEXT,                       -- cli / sdk-cli / claude-vscode…: -p and SDK sessions are hidden
  first_command      TEXT,                       -- slash command it opened with: /loop sessions are hidden
  file_size          INTEGER NOT NULL,
  file_mtime         REAL NOT NULL,
  indexed_bytes      INTEGER NOT NULL,           -- read up to here (always right after a newline)
  last_usage         TEXT,                       -- JSON of the last usage folded (a message read in two pieces)
  format             TEXT NOT NULL,              -- known / unknown (Claude Code changed its format)
  cc_version         TEXT,
  git_branch         TEXT,
  custom_title       TEXT,
  ai_title           TEXT,
  legacy_summary     TEXT,
  first_prompt       TEXT,                       -- excerpt <= 300 characters (decision 47)
  last_prompt        TEXT,                       -- excerpt <= 300 characters
  search_text        TEXT NOT NULL DEFAULT '',   -- titles + both prompts, lower case, no diacritics
  started_at         TEXT,
  last_activity_at   TEXT,
  prompts            INTEGER NOT NULL DEFAULT 0,
  has_reply          INTEGER NOT NULL DEFAULT 0,
  input_tokens       INTEGER NOT NULL DEFAULT 0,
  output_tokens      INTEGER NOT NULL DEFAULT 0,
  cache_write_tokens INTEGER NOT NULL DEFAULT 0,
  cache_read_tokens  INTEGER NOT NULL DEFAULT 0,
  models             TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX conversations_by_cwd ON conversations(home_cwd_key, last_activity_at);

CREATE TABLE conversation_marks (
  session_id TEXT PRIMARY KEY,                   -- no foreign key: the index can be rebuilt, marks stay
  starred    INTEGER NOT NULL DEFAULT 0,
  hidden     INTEGER NOT NULL DEFAULT 0,
  label      TEXT,                               -- not used by the UI yet
  updated_at TEXT NOT NULL
);

-- ===== v4: conversation reader version and origin =====
ALTER TABLE conversations RENAME COLUMN entrypoint TO started_from;
ALTER TABLE conversations ADD COLUMN reader_version INTEGER NOT NULL DEFAULT 0;

-- ===== v5: turn branches =====
CREATE TABLE turn_branches (
  id                 INTEGER PRIMARY KEY,
  project_id         TEXT REFERENCES projects(id) ON DELETE SET NULL,
  account_id         TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  source_session_id  TEXT NOT NULL,              -- the conversation branched
  source_turn        INTEGER NOT NULL,           -- the turn it was cut after (0 = the first), as the owner saw it
  source_turns       INTEGER NOT NULL,           -- turns the original had then (how many the branch left out)
  branch_point       TEXT NOT NULL,              -- the end of that turn in the original (opaque)
  branch_session_id  TEXT,                       -- the new conversation; null when it could not be made
  status             TEXT NOT NULL,              -- created | opened | open-failed | failed
  error_code         TEXT,                       -- DomainError code when failed / open-failed
  engine             TEXT NOT NULL,              -- what made it (adapter), e.g. agent-sdk
  engine_version     TEXT,
  tool_version       TEXT,                       -- the coding tool's version then (from the compatibility probe)
  duration_ms        INTEGER,                    -- time to make the branch
  created_at         TEXT NOT NULL
);
CREATE INDEX turn_branches_by_source ON turn_branches(source_session_id, created_at);
CREATE INDEX turn_branches_by_branch ON turn_branches(branch_session_id);

-- ===== v6: season setting renamed to scenery =====
UPDATE app_settings SET key = 'scenery' WHERE key = 'season';

-- ===== v7: memory shares removed =====
DROP TABLE memory_shares;
