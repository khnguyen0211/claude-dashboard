// Loads what the Projects page shows into its store: the list first, then the slower facts (running
// sessions), the machine's account with its last real /usage figures, add-form suggestions, settings.
// A failure of one part never blanks the others.
import type { ApiClient } from '../shared/api-client.ts';
import { errorMessage } from '../shared/toast.ts';
import { machineAccount, type ProjectsStore } from './projects-store.ts';

export class ProjectsData {
  readonly #api: ApiClient;
  readonly #store: ProjectsStore;

  constructor(api: ApiClient, store: ProjectsStore) {
    this.#api = api;
    this.#store = store;
  }

  async loadProjects(): Promise<void> {
    try {
      this.#store.update({ projects: await this.#api.projects(), listError: null });
    } catch (err) {
      this.#store.update({ listError: errorMessage(err) });
      return;
    }
    try {
      this.#store.update({ running: await this.#api.projectsRunning() });
    } catch {
      this.#store.update({ running: {} }); // not knowing what runs only hides the dots
    }
  }

  async loadAccount(): Promise<void> {
    try {
      const [accounts, limits] = await Promise.all([this.#api.accounts(), this.#api.lastKnownLimits().catch(() => null)]);
      const active = accounts.find((a) => a.state === 'active');
      const before = this.#store.state.account;
      if (!limits && before && before.email === active?.email) return; // the same account, with the figures it had
      this.#store.update({ account: active?.email ? machineAccount(active.email, limits?.[active.id]) : null });
    } catch {
      // not known is not "nobody is signed in": what the chip said stays
    }
  }

  async loadSuggestions(): Promise<void> {
    try {
      this.#store.update({ suggestions: await this.#api.projectSuggestions() });
    } catch {
      this.#store.update({ suggestions: [] });
    }
  }

  async loadSettings(): Promise<void> {
    try {
      this.#store.update({ settings: await this.#api.settings() });
    } catch {
      // the dialog falls back to the default
    }
  }

  refresh(): void {
    void this.loadProjects();
    void this.loadAccount();
  }
}
