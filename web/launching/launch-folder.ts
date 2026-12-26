// The folder part of <launch-dialog> ("Open Claude", "Resume a session"): the computer's folder dialog, a pasted path, or one
// click on a project / a folder Claude Code opened before. Nothing opens until the server says the folder is usable (never the
// home folder or a whole drive). The last folder used in this browser is there already, so Enter opens it again.
import { html, type TemplateResult } from 'lit';
import type { ApiClient } from '../shared/api-client.ts';
import type { FolderSuggestion } from '../shared/api-types.ts';
import { dialogStatus, type DialogStatus } from '../shared/dialog-status.ts';
import { tr } from '../shared/i18n.ts';
import { splitFolder } from '../shared/project-format.ts';
import { errorMessage } from '../shared/toast.ts';
import { folderChoices } from './launch-view.ts';
import { lastFolder } from './last-folder.ts';
import { folderSuggestionList } from '../projects/components/folder-suggestion-list.ts';
import { folderField } from '../projects/components/project-form-parts.ts';

const TYPING_PAUSE_MS = 350;

export class LaunchFolder {
  readonly #api: ApiClient;
  readonly #changed: () => void;
  #path = '';
  #usable = false;
  #typing = false;
  #browsing = false;
  #status: DialogStatus = { text: '' };
  #choices: readonly FolderSuggestion[] = [];
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(api: ApiClient, changed: () => void) {
    this.#api = api;
    this.#changed = changed;
  }

  /** The folder the terminal may open in; null = none yet, or one the server refused. */
  get usable(): string | null {
    return this.#usable ? this.#path.trim() : null;
  }

  /** A fresh question: the last folder if it still can be used, and what to choose from. */
  async start(): Promise<void> {
    clearTimeout(this.#timer);
    this.#path = lastFolder.load();
    this.#usable = this.#typing = this.#browsing = false;
    this.#status = { text: '' };
    const [projects, opened] = await Promise.all([
      this.#api.projects().catch(() => []),
      this.#api.projectSuggestions().catch(() => []),
      this.#path ? this.#check() : undefined,
    ]);
    this.#choices = folderChoices(projects, opened);
    if (!this.#usable) {
      this.#path = ''; // gone, or the home folder an older version remembered: choose again, without an error
      this.#status = { text: '' };
    }
  }

  #choose(path: string): void {
    this.#path = path;
    this.#typing = false;
    void this.#check();
  }

  #typed(value: string): void {
    this.#path = value;
    this.#usable = false;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.#check(), TYPING_PAUSE_MS);
    this.#changed();
  }

  async #check(): Promise<void> {
    const path = this.#path.trim();
    this.#usable = false;
    this.#status = { text: '' };
    this.#changed();
    if (!path) return;
    try {
      const checked = await this.#api.inspectProjectPath(path);
      if (path !== this.#path.trim()) return; // changed meanwhile
      this.#path = checked.path;
      this.#usable = true;
    } catch (err) {
      if (path === this.#path.trim()) this.#status = { text: errorMessage(err), kind: 'error' };
    }
    this.#changed();
  }

  /** The computer's folder dialog: starts at the chosen folder, else next to the first one offered. */
  async #browse(): Promise<void> {
    const start = this.#path.trim() || splitFolder(this.#choices[0]?.path ?? '').parent;
    this.#browsing = true;
    this.#changed();
    try {
      const { path } = await this.#api.pickProjectFolder(start || undefined);
      if (path) this.#choose(path);
    } catch (err) {
      this.#status = { text: errorMessage(err), kind: 'error' };
      this.#typing = true;
    } finally {
      this.#browsing = false;
      this.#changed();
    }
  }

  view(): TemplateResult {
    const field = folderField({
      id: 'la',
      path: this.#path,
      browsing: this.#browsing,
      typing: this.#typing,
      browse: () => void this.#browse(),
      startTyping: () => {
        this.#typing = true;
        this.#changed();
      },
      input: (value) => this.#typed(value),
    });
    const others = this.#choices.filter((c) => c.path !== this.#path);
    return html`${field} ${dialogStatus('la-status', this.#status)}
    ${folderSuggestionList(others, {
      title: tr('Your projects and folders opened before', 'Project của bạn và thư mục từng mở'),
      action: tr('Choose', 'Chọn'),
      choose: (path) => this.#choose(path),
    })}`;
  }
}
