// Schema of <data>/app.db, one step per version (plans/04-backend-architecture-and-tasks.md §1.3).
// A released step is never edited: change the schema by appending the next version.
// Never stored here: OAuth tokens, which account is active (always derived from ~/.claude), conversation text
// (only excerpts of the first and last prompt, <= 300 characters, for search: decision 47).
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

// A cache of Claude Code's transcripts (rebuilt from them at any time) + the owner's own marks. A row goes
// away with its transcript (decision 49): Claude Code deletes transcripts after cleanupPeriodDays.
const V3_CONVERSATIONS = `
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
`;

// The index records which reader read each row (a parser change re-reads every transcript), and stores where a session
// was started in the dashboard's words (the ACL maps Claude Code's own values: none of them reach the database).
const V4_CONVERSATION_READER = `
ALTER TABLE conversations RENAME COLUMN entrypoint TO started_from;
ALTER TABLE conversations ADD COLUMN reader_version INTEGER NOT NULL DEFAULT 0;
`;

// Every turn branch the dashboard made or tried (plans/09 §4.4): tracking + "Branched from …". The dashboard's own history,
// like `launches`: never deleted with a transcript, never holds a prompt or a reply (decision 47).
const V5_TURN_BRANCHES = `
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
`;

// The seasons became one kind of scenery beside the festivals (plan 13): the owner's choice moves to the new name.
const V6_SCENERY_SETTING = `UPDATE app_settings SET key = 'scenery' WHERE key = 'season';`;

// Memory shared by project is no longer managed here (decision 98): Claude Code's own setting stays in the projects that have it.
const V7_NO_MEMORY_SHARES = `DROP TABLE memory_shares;`;

export const MIGRATIONS: readonly Migration[] = [
  { version: 1, name: 'accounts and app state', sql: V1_ACCOUNTS_AND_APP_STATE },
  { version: 2, name: 'projects and launches', sql: V2_PROJECTS },
  { version: 3, name: 'conversations index and marks', sql: V3_CONVERSATIONS },
  { version: 4, name: 'conversation reader version and origin', sql: V4_CONVERSATION_READER },
  { version: 5, name: 'turn branches', sql: V5_TURN_BRANCHES },
  { version: 6, name: 'season setting renamed to scenery', sql: V6_SCENERY_SETTING },
  { version: 7, name: 'memory shares removed', sql: V7_NO_MEMORY_SHARES },
];
