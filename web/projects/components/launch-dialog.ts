// <launch-dialog>: before a project opens in a terminal, which account works there (plans/16)? The machine's account is chosen
// already, so Enter opens as before; another one runs side by side in a terminal of its own. Only one usable account:
// nothing is asked. Without a project ("Open Claude", "Resume a session") the same popup asks for the folder first
// (launch-folder.ts, decision 92). How many conversations run with each account arrives a moment later (the server asks Claude Code).
import { html, nothing, type TemplateResult } from 'lit';
import type { ApiClient } from '../../shared/api-client.ts';
import { limitLevel } from '../../shared/account-format.ts';
import { tr } from '../../shared/i18n.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { LaunchFolder } from './launch-folder.ts';
import { cacheWarning, choiceNote, launchChoices, launchTitle, type LaunchChoice, type LaunchQuestion } from '../launch-view.ts';

interface Answer {
  readonly accountId: string | null;
  /** null = a project was asked about: its folder is known. */
  readonly path: string | null;
}

/** The chosen account's id (null = the machine's), or undefined when the owner cancelled. */
export type PickAccount = (question: LaunchQuestion) => Promise<string | null | undefined>;

const figure = (label: string, value: number | null): TemplateResult =>
  html`<span class="la-figure"
    >${label}
    ${value === null ? html`<b class="pc is-none">—</b>` : html`<b class="pc ${limitLevel(value).cls}">${Math.round(value)}%</b>`}</span
  >`;

export class LaunchDialog extends WiredElement<{ api: ApiClient }> {
  #question: LaunchQuestion | null = null;
  #choices: readonly LaunchChoice[] = [];
  #chosen: LaunchChoice | null = null;
  #running: Readonly<Record<string, number>> = {};
  #folder: LaunchFolder | null = null;
  #answer: ((answer: Answer | undefined) => void) | null = null;
  /** From the click on: reading the accounts takes a moment, and a second click then must not take the popup from the first. */
  #asking = false;

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  /** Which account opens a project. Rejects when the accounts cannot be read (the caller says so, nothing opens). */
  readonly pick: PickAccount = async (question) => {
    const answer = await this.#ask(question);
    return answer && answer.accountId;
  };

  /** Which folder and account; undefined = cancelled. Always asks: there is no default folder to fall back to. */
  async pickFolder(mode: 'new' | 'choose'): Promise<{ path: string; accountId: string | null } | undefined> {
    const answer = await this.#ask({ project: null, mode });
    return answer?.path ? { path: answer.path, accountId: answer.accountId } : undefined;
  }

  async #ask(question: LaunchQuestion): Promise<Answer | undefined> {
    if (this.#asking) return undefined;
    this.#asking = true;
    try {
      return await this.#askOnce(question);
    } finally {
      this.#asking = false;
    }
  }

  async #askOnce(question: LaunchQuestion): Promise<Answer | undefined> {
    const { api } = this.deps;
    const folder = question.project ? null : new LaunchFolder(api, () => this.requestUpdate());
    const [accounts, limits] = await Promise.all([api.accounts(), api.lastKnownLimits().catch(() => ({})), folder?.start()]);
    const choices = launchChoices(accounts, limits);
    const first = choices[0] ?? null;
    if (!folder && choices.length < 2) return { accountId: first?.id ?? null, path: null };
    this.#question = question;
    this.#folder = folder;
    this.#choices = choices;
    this.#chosen = first;
    this.#running = {};
    const answered = new Promise<Answer | undefined>((resolve) => (this.#answer = resolve));
    this.requestUpdate();
    await this.updateComplete;
    this.querySelector('dialog')?.showModal();
    this.querySelector<HTMLElement>(folder && !folder.usable ? '#la-browse' : 'input:checked')?.focus();
    api.accountsRunning().then(
      (running) => {
        this.#running = running;
        this.requestUpdate();
      },
      () => undefined, // not knowing only hides the note
    );
    return answered;
  }

  #close(answer: Answer | undefined): void {
    const resolve = this.#answer;
    this.#answer = null; // before close(): its event must not answer "cancelled"
    this.querySelector('dialog')?.close();
    resolve?.(answer);
  }

  #open(): void {
    const path = this.#folder?.usable ?? null;
    if (this.#folder && !path) return; // Enter before a folder is chosen
    this.#close({ accountId: this.#chosen?.id ?? null, path });
  }

  #row(c: LaunchChoice): TemplateResult {
    const note = choiceNote(c, this.#running[c.id ?? ''] ?? 0);
    const read = c.readAt
      ? tr(`/usage figures read at ${c.readAt}`, `Số /usage lúc ${c.readAt}`)
      : tr('/usage not read yet', 'Chưa đọc /usage');
    return html`<label class="la-row" data-account=${c.id ?? ''}>
      <input
        type="radio"
        name="la-account"
        .checked=${c === this.#chosen}
        @change=${() => {
          this.#chosen = c;
          this.requestUpdate();
        }}
      />
      <span class="la-who"><b class="one-line" title=${c.email}>${c.email}</b>${note ? html`<small>${note}</small>` : nothing}</span>
      <span class="la-figures" title=${read}>${figure(tr('Session', 'Phiên'), c.session)}${figure(tr('Week', 'Tuần'), c.week)}</span>
    </label>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.wired) return nothing;
    const [q, chosen] = [this.#question, this.#chosen];
    const warning = q && chosen ? cacheWarning(q, chosen) : '';
    return html`<dialog class="modal" id="launch-dialog" aria-labelledby="la-title" @close=${() => this.#close(undefined)}>
      <h2 id="la-title">${q ? launchTitle(q) : ''}</h2>
      ${
        this.#folder
          ? html`${this.#folder.view()}
              <div class="field">Account</div>`
          : nothing
      }
      <form
        id="la-form"
        class="la-rows"
        aria-label="${tr('Account for this terminal', 'Account cho terminal này')}"
        @submit=${(e: Event) => {
          e.preventDefault();
          this.#open();
        }}
      >
        ${this.#choices.map((c) => this.#row(c))}
      </form>
      ${warning ? html`<p class="meta" id="la-warning">${warning}</p>` : nothing}
      <div class="modal-actions">
        <button class="btn" type="button" id="la-cancel" @click=${() => this.#close(undefined)}>${tr('Cancel', 'Huỷ')}</button>
        <button class="btn primary" type="submit" form="la-form" id="la-open" ?disabled=${Boolean(this.#folder && !this.#folder.usable)}>
          ${tr('Open', 'Mở')}
        </button>
      </div>
    </dialog>`;
  }
}

customElements.define('launch-dialog', LaunchDialog);
