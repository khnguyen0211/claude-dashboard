// English wording of every DomainError code (plan 12: the pages' default language). Same table as error-messages-vi.ts:
// a new code does not compile until both have it. Button names are the ones the pages show in English.
import type { ErrorParams } from '../domain/shared/error-codes.ts';
import { describeCompatibilityIssueEn } from './compatibility-messages-en.ts';
import type { MessageTable } from './error-messages-vi.ts';

/** Account actions and states in words (ACTION_NOT_ALLOWED). */
const ACTION_LABELS: Readonly<Record<string, string>> = {
  login: 'log in to',
  commit: 'save',
  discard: 'discard',
  switch: 'switch to',
  startUsageWindow: 'start a session with',
  readLimits: 'read the limits of',
  readTokenUsage: 'read the token usage of',
  openProject: 'open Claude with',
  logout: 'sign out of',
  remove: 'remove',
};
const STATE_LABELS: Readonly<Record<string, string>> = {
  draft: 'still a draft',
  active: 'in use',
  ready: 'ready',
  disconnected: 'signed out',
  mismatch: "holding another account's token",
};

/** Conversation actions and states in words (CONVERSATION_ACTION_NOT_ALLOWED). */
const CONVERSATION_ACTION_LABELS: Readonly<Record<string, string>> = { resume: 'resume', fork: 'copy', star: 'star', hide: 'hide' };
const CONVERSATION_STATE_LABELS: Readonly<Record<string, string>> = {
  'no-reply': 'has no reply yet',
  running: 'is running in another terminal',
  'running-background': 'is running in the background',
};

const SWITCH_CHECKS: Record<ErrorParams['SWITCH_RESULT_MISMATCH']['check'], (email: string) => string> = {
  'live-not-target': () => '~/.claude is not signed in to the chosen account after writing',
  'target-token-still-in-vault': () => "the chosen account's token is still in its vault",
  'current-token-not-parked': (email) => `the token of ${email} is not in its vault`,
};

export const ERROR_MESSAGES_EN: MessageTable = {
  INVALID_REQUEST: () => 'The request is not valid',
  INVALID_JSON: () => 'The request is not valid JSON',
  BODY_TOO_LARGE: () => 'The request is too large',
  ENDPOINT_NOT_FOUND: () => 'There is no such API',
  UNAUTHORIZED: () => 'The session has ended, unlock again with Windows Hello',

  APP_DATA_FILE_INVALID: ({ file }) =>
    `A data file of the dashboard is damaged (not valid JSON): ${file}. Fix or restore it, then try again.`,
  APP_DB_UNAVAILABLE: ({ file, problem }) =>
    problem === 'newer-schema'
      ? `The database ${file} was made by a newer dashboard. Update the dashboard's code (git pull), then start it again.`
      : problem === 'no-backup'
        ? `The database ${file} has to be upgraded, but no copy of it could be made first (disk full, or a program has its folder open?). Nothing was changed; fix that and start again.`
        : `Could not open the dashboard's database (${file}). Nothing was overwritten; see the server log, restore the file and start again.`,
  APP_DB_IMPORT_FAILED: ({ file }) =>
    `Moving ${file} into the database did not match when checked, so it was undone and the file is unchanged. See the server log.`,
  SETTING_INVALID: ({ key }) => `The value of the setting "${key}" is not valid.`,
  PORT_IN_USE: ({ port }) =>
    `Port ${port} is in use (the dashboard already runs in another window, or another program uses it). Open http://localhost:${port}, or close that program (restart.bat), or use another port: $env:PORT=5000; npm start`,

  ACCOUNT_NOT_FOUND: () => 'This account does not exist',
  ACCOUNT_ALREADY_SAVED: () => 'This account is already saved',
  NOT_A_DRAFT: () => 'Only a draft account can be discarded',
  DRAFT_NOT_CONNECTED: () => 'Claude is not connected yet: log in before saving.',
  DUPLICATE_ACCOUNT: ({ email }) => `The account ${email} is already in the dashboard.`,
  ACTIVE_ACCOUNT_CANNOT_BE_REMOVED: () => 'The account in use cannot be removed. Switch to another account first.',
  LEGACY_DATA_NOT_MERGED: ({ vaultDir }) =>
    `The vault ${vaultDir} still holds old data (conversations, history) that is not merged into ~/.claude. Switch accounts once to merge it, then remove the vault.`,
  ACCOUNT_NOT_CONNECTED: () => 'This account is not connected to Claude.',
  ACCOUNT_IN_USE: ({ count }) => `${count} Claude Code session(s) are running with this account. Close them first.`,
  SESSIONS_UNKNOWN: () =>
    'Claude Code did not say which sessions are running with this account, so nothing was changed. Close its terminals, or try again.',
  ACTIVE_SESSIONS_RUNNING: ({ count }) =>
    `${count} Claude Code session(s) are running with this account. They stop working once it is signed out.`,
  VAULT_IN_USE: ({ dir }) => `A program is using ${dir}, so nothing was removed. Close it, then try again.`,
  ACCOUNT_WORKSPACE_NOT_READY: ({ dir }) =>
    `Could not prepare ${dir} for this account: another program is using a file in it. Close it and try again.`,
  ACCOUNT_QUERY_AMBIGUOUS: ({ query, known }) => `"${query}" matches several accounts: ${known}`,
  ACCOUNT_QUERY_NO_MATCH: ({ query, known }) => `There is no account "${query}". Known: ${known}`,
  ACTION_NOT_ALLOWED: ({ action, state }) =>
    `Cannot ${ACTION_LABELS[action] ?? action} an account that is ${STATE_LABELS[state] ?? state}.`,

  USAGE_ONLY_FOR_ACTIVE: () => 'Token usage is read from ~/.claude, so only the account in use has it.',
  WORK_DIR_NOT_FOUND: ({ dir }) => `The folder does not exist: ${dir}`,
  ACTIVATION_RUNNING: () => 'A session is already being started for this account, wait a moment.',
  ACTIVE_ACCOUNT_LOGIN: () => 'The account in use is already logged in in ~/.claude, it is not logged in again here.',
  INVALID_EMAIL: () => 'The email is not valid',
  INVALID_LOGIN_CODE: () => 'The code is not valid',
  LOGIN_NOT_PENDING: () => 'No login is waiting',
  LOGIN_TIMEOUT: ({ minutes }) => `Waited too long (${minutes} minutes)`,
  LOGIN_WRONG_ACCOUNT: ({ got, expected }) =>
    `You logged in with ${got || 'another account'}, not ${expected}. It was undone and the token vault is as before. Pick the right account.`,

  CONFIRMED_SESSIONS_MISSING: () => 'The list of confirmed sessions is missing (it is shown before a switch).',
  SWITCH_IN_PROGRESS: () => 'Accounts are being switched, try again in a few seconds.',
  SWITCH_ALREADY_RUNNING: ({ pid }) => `Another switch is running (pid ${pid}). Wait for it to finish, then try again.`,
  SESSIONS_CHANGED: () => 'A new Claude Code session opened after you saw the list. Look at the list again, then confirm.',
  SESSIONS_NOT_STOPPED: () => 'Some running Claude Code sessions could not be closed. Quit them by hand, then try again.',
  TARGET_NOT_LOGGED_IN: ({ email, vaultDir }) =>
    `The account ${email} is not logged in (no token in ${vaultDir}). Reconnect it in the dashboard.`,
  TARGET_PROFILE_MISSING: ({ stateFile }) => `The Claude profile is missing in ${stateFile}. Reconnect this account in the dashboard.`,
  VAULT_HOLDS_OTHER_ACCOUNT: ({ vaultDir, email }) =>
    `The vault ${vaultDir} holds the token of another account, not ${email}. Reconnect the right account in the dashboard.`,
  LIVE_STATE_INVALID: ({ file }) => `${file} is not valid JSON: stopped so that no data is lost.`,
  UNKNOWN_LIVE_ACCOUNT: ({ who }) =>
    `~/.claude is logged in to ${who || 'an unknown account'}, which is not in the dashboard. Add that account (or /logout) before switching.`,
  SWITCH_RESULT_MISMATCH: ({ check, email }) => SWITCH_CHECKS[check](email),
  SWITCH_FAILED_RESTORED: (_, cause) => `The switch failed and everything was put back: ${cause ?? 'unknown error'}`,
  SWITCH_FAILED_NOT_RESTORED: ({ backupFile, restoreError }, cause) =>
    `The switch failed (${cause ?? 'unknown error'}) and NOT everything could be put back (${restoreError}). ~/.claude.json from before the switch: ${backupFile}`,
  SWITCH_BLOCKED_INCOMPATIBLE: ({ check, subject }) =>
    `Switching is locked so that no token is lost: ${describeCompatibilityIssueEn({ check, subject: subject || null })}`,
  STATE_FILE_UNREADABLE: ({ file }) => `${file} could not be read: stopped merging so that no data is lost.`,

  CLAUDE_NOT_FOUND: () =>
    'The claude command was not found on PATH. Install Claude Code (or open a new terminal after installing), then try again.',
  CLAUDE_TIMEOUT: ({ seconds }) => `Claude did not answer within ${seconds} seconds`,
  CLAUDE_FAILED: ({ detail }) => detail || 'Claude returned nothing',

  PROJECT_PATH_NOT_ABSOLUTE: () => 'An absolute path to the project folder is needed.',
  PROJECT_DIR_NOT_FOUND: ({ dir }) => `The folder does not exist: ${dir}`,
  PROJECT_DIR_IS_DRIVE_ROOT: () => 'Not a whole drive: choose the folder of the work itself.',
  PROJECT_DIR_IS_HOME: () => 'Not the home folder, nor a folder that contains it: choose the folder of the work itself.',
  PROJECT_NOT_FOUND: () => 'This project does not exist (it may have been removed from the list).',
  PROJECT_ALREADY_ADDED: ({ name }) => `This folder is already in the list: "${name}".`,
  PROJECT_NAME_INVALID: () => 'The name needs 1 to 60 characters.',
  PROJECT_COLOR_INVALID: () => 'The colour is not valid.',
  PROJECT_ENTRY_NOT_FOUND: ({ path }) => `Not in the project (or not allowed to be seen): ${path}`,
  FOLDER_PICKER_OPEN: () => 'The folder window is already open on the computer.',
  FOLDER_PICKER_FAILED: () => 'Could not open the folder window: paste the path into the Folder field.',
  NO_ACTIVE_ACCOUNT: () => 'No account is in use on this machine (~/.claude is signed out). Choose one on the Accounts page first.',
  SESSION_ID_INVALID: () => 'The conversation id is not valid.',
  CONVERSATION_NOT_FOUND: () => 'This conversation is no longer in the project (Claude Code may have deleted it).',
  CONVERSATION_ACTION_NOT_ALLOWED: ({ action, state }) =>
    `Cannot ${CONVERSATION_ACTION_LABELS[action] ?? action} a conversation that ${CONVERSATION_STATE_LABELS[state] ?? state}.`,
  TRANSCRIPT_UNREADABLE: () => 'Claude Code changed its format, so the turns cannot be read yet. Resume and Copy still work.',
  CONVERSATION_RUNNING: () => 'This conversation is open in another terminal.',
  CONVERSATION_RUNNING_BACKGROUND: () => 'This conversation runs in the background: only a copy can be opened.',
  TURN_BRANCH_UNAVAILABLE: () => 'Branching does not work with this version of Claude Code / the SDK. Copy and Resume work as usual.',
  TURN_BRANCH_POINT_NOT_FOUND: () => 'The conversation has just changed. Its turns were loaded again, choose once more.',
  TURN_BRANCH_FAILED: () => 'Could not create the branch. The original is unchanged.',
  TURN_BRANCH_OPEN_FAILED: () => 'The branch was created but no terminal opened. It is in the list: press Resume to open it.',

  PASSKEY_NEEDS_SESSION: () => 'There is already a passkey. Verify before adding another device.',
  SETUP_CODE_INVALID: () => "The setup code is not right (see the server's console).",
  PASSKEY_REGISTRATION_FAILED: () => 'Could not register the passkey',
  PASSKEY_NOT_REGISTERED: () => 'No passkey is registered',
  STEP_UP_REQUIRED: () => 'This needs a passkey check',
  PASSKEY_UNKNOWN: () => 'The passkey is not known',
  PASSKEY_ASSERTION_INVALID: () => 'The passkey check is not valid or has expired for this action: try again.',
};
