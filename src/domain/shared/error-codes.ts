// Every error the dashboard reports on purpose, keyed by a stable code, with the data its message
// needs. Adding a code here makes TypeScript require its message (src/i18n/error-messages-vi.ts)
// and its HTTP status (src/interfaces/http/http-error-mapper.ts), so none can be forgotten.
// Params hold plain values only; anything else the client needs travels in DomainError#details.

type None = Record<string, never>;

export interface ErrorParams {
  // Requests
  INVALID_REQUEST: None;
  INVALID_JSON: None;
  BODY_TOO_LARGE: None;
  ENDPOINT_NOT_FOUND: None;
  UNAUTHORIZED: None;

  // The dashboard's own data files
  APP_DATA_FILE_INVALID: { file: string };
  /** app.db cannot be opened, is corrupt, or was written by a newer version of the dashboard. */
  APP_DB_UNAVAILABLE: { file: string; problem: 'cannot-open' | 'newer-schema' };
  /** The one-time JSON → app.db import read back something else than the file: nothing was kept. */
  APP_DB_IMPORT_FAILED: { file: string };
  SETTING_INVALID: { key: string };
  /** The server's port is taken (another dashboard, or another program): only printed on the console at startup. */
  PORT_IN_USE: { port: number };

  // Account registry and lifecycle
  ACCOUNT_NOT_FOUND: None;
  ACCOUNT_ALREADY_SAVED: None;
  NOT_A_DRAFT: None;
  DRAFT_NOT_CONNECTED: None;
  DUPLICATE_ACCOUNT: { email: string };
  ACTIVE_ACCOUNT_CANNOT_BE_REMOVED: None;
  LEGACY_DATA_NOT_MERGED: { vaultDir: string };
  ACCOUNT_NOT_CONNECTED: None;
  /** Its token is in use by terminals of its own (plans/16): logging out or removing it would cut them off. */
  ACCOUNT_IN_USE: { count: number };
  /** What runs with it could not be read: not known is not "nothing" (rule 13). */
  SESSIONS_UNKNOWN: None;
  /** Signing out the machine's account while sessions run needs the owner's yes to exactly this many (decision 96). */
  ACTIVE_SESSIONS_RUNNING: { count: number };
  /** A program works in its token folder: it cannot be removed now, and nothing was. */
  VAULT_IN_USE: { dir: string };
  /** Its config folder could not be made to share the owner's setup (a file in it is in use). */
  ACCOUNT_WORKSPACE_NOT_READY: { dir: string };
  ACCOUNT_QUERY_AMBIGUOUS: { query: string; known: string };
  ACCOUNT_QUERY_NO_MATCH: { query: string; known: string };
  ACTION_NOT_ALLOWED: { action: string; state: string };

  // Account actions
  USAGE_ONLY_FOR_ACTIVE: None;
  WORK_DIR_NOT_FOUND: { dir: string };
  ACTIVATION_RUNNING: None;
  ACTIVE_ACCOUNT_LOGIN: None;
  INVALID_EMAIL: None;
  INVALID_LOGIN_CODE: None;
  LOGIN_NOT_PENDING: None;
  LOGIN_TIMEOUT: { minutes: number };
  /** A re-login ended on another Claude account; the vault was put back. `got` is '' when unknown. */
  LOGIN_WRONG_ACCOUNT: { got: string; expected: string };

  // Account switch
  CONFIRMED_SESSIONS_MISSING: None;
  SWITCH_IN_PROGRESS: None;
  SWITCH_ALREADY_RUNNING: { pid: number };
  SESSIONS_CHANGED: None;
  SESSIONS_NOT_STOPPED: None;
  TARGET_NOT_LOGGED_IN: { email: string; vaultDir: string };
  TARGET_PROFILE_MISSING: { stateFile: string };
  VAULT_HOLDS_OTHER_ACCOUNT: { vaultDir: string; email: string };
  LIVE_STATE_INVALID: { file: string };
  UNKNOWN_LIVE_ACCOUNT: { who: string }; // '' when the live config has no readable email
  SWITCH_RESULT_MISMATCH: { check: 'live-not-target' | 'target-token-still-in-vault' | 'current-token-not-parked'; email: string };
  SWITCH_FAILED_RESTORED: None; // the reason is the error's `cause`
  SWITCH_FAILED_NOT_RESTORED: { backupFile: string; restoreError: string };
  STATE_FILE_UNREADABLE: { file: string };
  SWITCH_BLOCKED_INCOMPATIBLE: { check: 'credentials-in-keychain' | 'credentials-format-changed'; subject: string };

  // Claude Code CLI runs
  CLAUDE_NOT_FOUND: None;
  CLAUDE_TIMEOUT: { seconds: number };
  CLAUDE_FAILED: { detail: string };

  // Project-shared memory
  PROJECT_PATH_NOT_ABSOLUTE: None;
  PROJECT_DIR_NOT_FOUND: { dir: string };
  PROJECT_DIR_IS_DRIVE_ROOT: None;
  PROJECT_DIR_IS_HOME: None;
  SETTINGS_FILE_INVALID: { file: string };
  PROJECT_MEMORY_NOT_ENABLED: None;

  // Projects (shortcuts to project folders, plan 04 Phase 1)
  PROJECT_NOT_FOUND: None;
  PROJECT_ALREADY_ADDED: { name: string };
  PROJECT_NAME_INVALID: None;
  PROJECT_COLOR_INVALID: None;
  /** Not in the project, never shown (sensitive / noise / git-ignored), or not of the expected kind. */
  PROJECT_ENTRY_NOT_FOUND: { path: string };
  /** The folder dialog is already open on the computer (one at a time). */
  FOLDER_PICKER_OPEN: None;
  /** The folder dialog could not be shown (not Windows, PowerShell failed). */
  FOLDER_PICKER_FAILED: None;
  /** ~/.claude is logged in as no account: a terminal would open logged out. */
  NO_ACTIVE_ACCOUNT: None;
  SESSION_ID_INVALID: None;

  // Conversations of a project (plans/05-conversations-implementation.md)
  /** Not a conversation of this project that Claude Code still keeps (or one it hides, like `claude -p`). */
  CONVERSATION_NOT_FOUND: None;
  CONVERSATION_ACTION_NOT_ALLOWED: { action: string; state: string };
  /** Claude Code wrote it in a format the dashboard does not read: its turns cannot be shown (resume still works). */
  TRANSCRIPT_UNREADABLE: None;
  /** A terminal has it open: resuming it here too would interleave two conversations in one file (decision 38). */
  CONVERSATION_RUNNING: None;
  /** A background session runs it: Claude Code refuses to resume it with our flags, only a copy can be opened. */
  CONVERSATION_RUNNING_BACKGROUND: None;

  // Turn branches (plans/09-conversation-branch.md §4.5)
  /** What makes branches is missing or changed (its probe failed): resume and copy still work. */
  TURN_BRANCH_UNAVAILABLE: None;
  /** The chosen turn end is not on the conversation's active branch any more (rewound since it was shown). */
  TURN_BRANCH_POINT_NOT_FOUND: None;
  /** The branch could not be made (timeout, crash, an unexpected answer): the original is untouched. */
  TURN_BRANCH_FAILED: { reason: string };
  /** The branch was made but its terminal did not open: it is listed, Resume opens it. */
  TURN_BRANCH_OPEN_FAILED: None;

  // Passkey (Windows Hello)
  PASSKEY_NEEDS_SESSION: None;
  SETUP_CODE_INVALID: None;
  PASSKEY_REGISTRATION_FAILED: None;
  PASSKEY_NOT_REGISTERED: None;
  STEP_UP_REQUIRED: None;
  PASSKEY_UNKNOWN: None;
  PASSKEY_ASSERTION_INVALID: None;
}

export type ErrorCode = keyof ErrorParams;
