// Read-only parsers of the JSON files app.db replaces (accounts.json, session-activations.json,
// shared-memory-projects.json, audit.jsonl), used only by the one-time import. Same rules as the old
// stores: a broken accounts.json is APP_DATA_FILE_INVALID (never "no accounts"); the other three were
// best effort and stay so (unreadable parts are skipped).
import fs from 'node:fs';
import type { Activation } from '../../../application/ports/activation-repository.ts';
import { Account, isAccountId, type ProfileSnapshot } from '../../../domain/account/account.ts';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import { readAppDataFile } from '../app-data-file.ts';
import { readJsonOrNull } from '../json-file.ts';
import type { VaultPaths } from '../vault-paths.ts';

interface StoredAccount {
  readonly id: string;
  readonly configDir?: string | null;
  readonly draft?: true;
  readonly profile?: ProfileSnapshot;
  readonly createdAt?: string;
}

function isStoredAccount(value: unknown): value is StoredAccount {
  const v = value as StoredAccount | null;
  return Boolean(v && isAccountId(v.id) && (v.configDir === null || v.configDir === undefined || typeof v.configDir === 'string'));
}

/** Accounts of accounts.json in file order; APP_DATA_FILE_INVALID when broken or malformed. */
export function readLegacyAccounts(file: string, paths: VaultPaths): Account[] {
  const raw = readAppDataFile(file) ?? [];
  if (!Array.isArray(raw) || !raw.every(isStoredAccount)) throw new DomainError('APP_DATA_FILE_INVALID', { file });
  return raw.map(
    (s) =>
      new Account({
        id: s.id,
        // configDir null = the default vault (accounts saved before vaults had their own field)
        vaultDir: s.configDir ? paths.expandHome(s.configDir) : paths.defaultVaultDir(s.id),
        draft: Boolean(s.draft),
        profile: s.profile ?? null,
        createdAt: s.createdAt ?? null,
      }),
  );
}

const isActivation = (v: unknown): v is Activation => {
  const a = v as Activation | null;
  return Boolean(a && typeof a.at === 'string' && typeof a.model === 'string' && typeof a.reply === 'string');
};

/** { accountId: Activation } of session-activations.json; unreadable entries skipped. */
export function readLegacyActivations(file: string): Map<string, Activation> {
  const data = readJsonOrNull(file);
  const entries = data && typeof data === 'object' && !Array.isArray(data) ? Object.entries(data) : [];
  return new Map(entries.filter((e): e is [string, Activation] => isActivation(e[1])));
}

/** Project roots of shared-memory-projects.json. */
export function readLegacyMemoryShares(file: string): string[] {
  const roots = readJsonOrNull(file);
  return Array.isArray(roots) ? roots.filter((r): r is string => typeof r === 'string') : [];
}

export interface LegacyAuditLine {
  readonly at: string;
  readonly pid: number;
  readonly event: { readonly type: string; readonly [key: string]: unknown };
}

/** Lines of audit.jsonl ({ at, pid, ...event }); broken lines skipped. */
export function readLegacyAuditLines(file: string): LegacyAuditLine[] {
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return [];
  }
  const lines: LegacyAuditLine[] = [];
  for (const line of text.split('\n')) {
    try {
      const { at, pid, ...event } = JSON.parse(line) as { at?: unknown; pid?: unknown; type?: unknown };
      if (typeof at === 'string' && typeof event.type === 'string') {
        lines.push({ at, pid: typeof pid === 'number' ? pid : 0, event: event as LegacyAuditLine['event'] });
      }
    } catch {
      // empty or broken line: skipped (the audit log was best effort)
    }
  }
  return lines;
}
