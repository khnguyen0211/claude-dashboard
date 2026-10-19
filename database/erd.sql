-- Schema of app.db (Claude Account Dashboard). GENERATED from the migrations: do not edit, run `npm run db:erd`.
-- Source: src/infrastructure/persistence/sqlite/migrations.ts · Diagram: database/erd.html
-- Live file: %LOCALAPPDATA%\claude-account-dashboard\app.db (never in the repo; tokens are never stored).
-- Schema version: 1 (PRAGMA user_version)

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
