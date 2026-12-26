// The two cards under the opening (plan 17), as on the app's home page: the account in use and the others. "Use" hands the machine over,
// here among sample accounts; the page's scene answers to it.
import { html, render, type TemplateResult } from 'lit';
import { icon } from '../manage/admin-icons.ts';
import { limitBar, limitBlock, limitPercent } from '../manage/components/limit-parts.ts';
import { tr } from '../shared/i18n.ts';
import { SAMPLE_ACCOUNTS, type SampleAccount } from './sample-accounts.ts';

const inUse = (a: SampleAccount): TemplateResult =>
  html`<header>
      <div class="who">
        <small>${tr('In use on this machine', 'Đang dùng cho cả máy')}</small>
        <h2>${a.name}</h2>
        <small>${a.email} · ${a.plan}</small>
      </div>
      <span class="btn primary" aria-hidden="true">${icon('terminal')}${tr('Open Claude', 'Mở Claude')}</span>
    </header>
    <div class="lms">${limitBlock(a.session)}${limitBlock(a.week)}</div>`;

const others = (active: SampleAccount, use: (a: SampleAccount) => void): TemplateResult =>
  html`<header>
      <h2>${tr('Other accounts', 'Account khác')}</h2>
      <small>${tr('week', 'tuần')}</small>
    </header>
    <ul>
      ${SAMPLE_ACCOUNTS.filter((a) => a !== active).map(
        (a) =>
          html`<li>
            <span class="nm">${a.name}</span>${limitBar(a.week)}${limitPercent(a.week)}<button
              class="btn"
              type="button"
              aria-label="${tr('Use', 'Dùng')} ${a.name}"
              @click=${() => use(a)}
            >
              ${tr('Use', 'Dùng')}
            </button>
          </li>`,
      )}
    </ul>`;

export function startAccountCards(now: HTMLElement, rest: HTMLElement, onUse: () => void): void {
  const show = (active: SampleAccount): void => {
    render(inUse(active), now);
    render(
      others(active, (a) => {
        show(a);
        onUse();
      }),
      rest,
    );
  };
  const [first] = SAMPLE_ACCOUNTS;
  if (first) show(first);
}
