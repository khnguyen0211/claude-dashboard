// The state files of the cache guard add-on (scripts/cache-guard, this project's own format): a copy of a conversation
// starts with the state of its original, so the guard knows from the first prompt whose cache it can reuse and how much
// would be sent again. Without the add-on installed nothing is there to copy. Never throws: it is only a warning aid.
import fs from 'node:fs';
import path from 'node:path';

const SESSION_ID = /^[\w-]{1,100}$/;

export class CacheGuardFiles {
  readonly #stateDir: () => string;

  /** `claudeDir` = ~/.claude: the add-on keeps its state next to its scripts there, for every account. */
  constructor(claudeDir: () => string) {
    this.#stateDir = () => path.join(claudeDir(), 'hooks', 'cache-guard', 'state');
  }

  copyState(from: string, to: string): void {
    if (![from, to].every((id) => SESSION_ID.test(id))) return;
    try {
      const { snapshot } = JSON.parse(fs.readFileSync(path.join(this.#stateDir(), `${from}.json`), 'utf8')) as { snapshot?: unknown };
      if (snapshot) fs.writeFileSync(path.join(this.#stateDir(), `${to}.json`), JSON.stringify({ snapshot, lastBlock: null }));
    } catch {
      // not installed, or the original was never measured: the guard lets the copy through, as for any new conversation
    }
  }
}
