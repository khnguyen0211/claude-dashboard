// A Claude account saved in the dashboard. Identity comes from Claude (no user-chosen names): the
// profile snapshot keeps an account recognisable after its token expires or is logged out.
// Immutable: changes return a new Account. Where its token is (live config or its vault) and whether
// it is logged in are facts read elsewhere, see account-state.ts.

/** Non-secret profile fields remembered once an account has connected. */
export interface ProfileSnapshot {
  readonly accountUuid: string;
  readonly email: string | null;
  readonly displayName: string | null;
  readonly organizationName: string | null;
  readonly subscriptionType: string | null;
  readonly rateLimitTier: string | null;
}

const ACCOUNT_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const isAccountId = (id: unknown): id is string => typeof id === 'string' && ACCOUNT_ID.test(id);

export class Account {
  readonly id: string;
  /** Where its token is parked while another account is active (absolute path). */
  readonly vaultDir: string;
  /** Created by the "connect account" popup and not saved yet. */
  readonly draft: boolean;
  readonly profile: ProfileSnapshot | null;
  /** ISO time it was saved (left the draft state); null for accounts saved before this was recorded. */
  readonly createdAt: string | null;

  constructor({
    id,
    vaultDir,
    draft = false,
    profile = null,
    createdAt = null,
  }: {
    id: string;
    vaultDir: string;
    draft?: boolean;
    profile?: ProfileSnapshot | null;
    createdAt?: string | null;
  }) {
    if (!isAccountId(id)) throw new Error(`invalid account id: ${JSON.stringify(id)}`);
    this.id = id;
    this.vaultDir = vaultDir;
    this.draft = draft;
    this.profile = profile;
    this.createdAt = createdAt;
  }

  get accountUuid(): string | null {
    return this.profile?.accountUuid ?? null;
  }

  /** Email for messages, falling back to the id. */
  get label(): string {
    return this.profile?.email || this.id;
  }

  withProfile(profile: ProfileSnapshot): Account {
    return new Account({ id: this.id, vaultDir: this.vaultDir, draft: this.draft, profile, createdAt: this.createdAt });
  }

  /** A draft becomes a saved account; `at` = ISO time it was saved. */
  committed(at: string): Account {
    return new Account({ id: this.id, vaultDir: this.vaultDir, draft: false, profile: this.profile, createdAt: at });
  }
}

/** True when two snapshots carry the same values (refresh only when something changed). */
export function sameProfile(a: ProfileSnapshot | null, b: ProfileSnapshot | null): boolean {
  if (!a || !b) return a === b;
  return (
    (Object.keys(a) as Array<keyof ProfileSnapshot>).every((key) => a[key] === b[key]) && Object.keys(a).length === Object.keys(b).length
  );
}
