// The login part of the connect popup (connect-account-dialog.ts): the login button, where it stands, the login on its way, and
// once logged in who the account is.
import { html, nothing, type TemplateResult } from 'lit';
import type { AccountView } from '../../shared/api-types.ts';
import { dialogStatus, type DialogStatus } from '../../shared/dialog-status.ts';
import { tr } from '../../shared/i18n.ts';
import type { LoginPanelState } from '../dashboard-store.ts';
import { accountProfile, connectedRows } from './account-profile.ts';
import { loginPanel, type LoginPanelActions } from './login-panel.ts';

export interface ConnectLoginOptions {
  readonly draft: string | null;
  readonly login: LoginPanelState | undefined;
  readonly profile: AccountView | null;
  readonly status: DialogStatus;
  /** The button's label; null = no button now. */
  readonly button: string | null;
  readonly start: () => void;
  readonly actions: LoginPanelActions;
}

export const connectLoginArea = ({ draft, login, profile, status, button, start, actions }: ConnectLoginOptions): TemplateResult =>
  html`<div class="connect-login" id="connect-login-area">
    <div class="connect-login-head">
      <strong>${tr('Connect', 'Kết nối')}</strong>
      <button class="btn primary" type="button" id="connect-login-btn" ?hidden=${button === null} @click=${start}>${button ?? ''}</button>
    </div>
    ${dialogStatus('connect-status', status)}
    <div class="slot" id=${draft ? `login-${draft}` : nothing}>${draft ? loginPanel(draft, login, actions) : nothing}</div>
    <div class="sa-info connect-profile" id="connect-profile" ?hidden=${!profile}>
      ${profile ? accountProfile(connectedRows(profile)) : nothing}
    </div>
  </div>`;
