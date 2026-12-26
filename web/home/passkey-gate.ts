// The passkey gate of the home page: an app tile opens its protected page; without a session it asks Windows Hello first, or
// registers the first passkey with the setup code the server printed in its console. A page may host it (GateHost, the home page of "Lighthouse", plan 12): it shows the waiting itself and
// decides what happens once unlocked; the dialog then only opens for what needs words (an error, the setup code).
import type { ApiClient } from '../shared/api-client.ts';
import { webauthn } from '../shared/webauthn-browser.ts';
import { tr } from '../shared/i18n.ts';
import { HELLO_HINT, WORDS, type GateMode } from './passkey-gate-words.ts';

const OPEN_DELAY_MS = 350; // let "Verified" show before leaving

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Windows Hello (PIN/biometric) must be available as a platform authenticator. */
async function platformAuthenticatorReady(): Promise<boolean> {
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export interface GateHost {
  /** Windows Hello is up / over (without success: the dialog says why). */
  readonly asking: (on: boolean) => void;
  readonly unlocked: (target: string) => void;
}

export class PasskeyGate {
  readonly #api: ApiClient;
  readonly #host: GateHost | null;
  readonly #dialog = $<HTMLDialogElement>('gate');
  #mode: GateMode = 'auth';
  #busy = false;
  #target = '/manage/';

  constructor(api: ApiClient, host: GateHost | null = null) {
    this.#api = api;
    this.#host = host;
    $('gate-go').addEventListener('click', () => void this.#go());
    $('setup-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!this.#busy) void this.#register();
    });
    $('gate-cancel').addEventListener('click', () => this.#dialog.close());
  }

  #go(): Promise<void> {
    if (this.#mode === 'register') return this.#register();
    if (this.#mode === 'auth') return this.#authenticate();
    this.#dialog.close();
    return this.open(this.#target);
  }

  /** Shows on the tile whether the session is open. */
  async showLockState(): Promise<void> {
    const status = await this.#api.authStatus().catch(() => null);
    if (status) this.#setLockPill(status.authenticated);
  }

  /** A tile was clicked: go straight there with a session, else through Windows Hello. */
  async open(target: string): Promise<void> {
    this.#target = target;
    if (!webauthn().browserSupportsWebAuthn()) {
      this.#show('auth');
      return this.#status(tr('This browser does not support passkeys.', 'Trình duyệt này không hỗ trợ passkey.'), 'error');
    }
    const status = await this.#api.authStatus().catch((err: unknown) => this.#friendlyError(err));
    if (typeof status === 'string') {
      this.#show('unreachable');
      return this.#status(status, 'error');
    }
    if (status.authenticated) return this.#host ? this.#host.unlocked(target) : location.assign(target);
    const ready = await platformAuthenticatorReady();
    if (this.#host && ready && status.registered) return this.#authenticateInHost(this.#host);
    this.#show(status.registered ? 'auth' : 'register');
    if (!ready) {
      return this.#status(
        tr(
          'Windows Hello was not found. Go to Settings → Accounts → Sign-in options and set a PIN.',
          'Không tìm thấy Windows Hello. Vào Settings → Accounts → Sign-in options để đặt PIN.',
        ),
        'error',
      );
    }
    if (this.#mode === 'auth')
      await this.#authenticate(); // open Windows Hello immediately
    else $('setup-code').focus();
  }

  #show(mode: GateMode): void {
    this.#mode = mode;
    const words = WORDS[mode];
    $('gate-title').textContent = words.title;
    $('gate-text').textContent = words.text;
    $('setup-form').hidden = mode !== 'register';
    $('gate-go').textContent = words.go;
    this.#status('');
    if (!this.#dialog.open) this.#dialog.showModal();
  }

  #status(text: string, kind: '' | 'ok' | 'error' = ''): void {
    $('gate-status').textContent = text;
    $('gate-status').className = `gate-status ${kind}`;
  }

  #setBusy(on: boolean): void {
    this.#busy = on;
    $<HTMLButtonElement>('gate-go').disabled = on;
    document.querySelector('.gate-icon')?.classList.toggle('busy', on);
  }

  /** Every app tile shows whether the managed pages are unlocked. */
  #setLockPill(unlocked: boolean): void {
    for (const pill of document.querySelectorAll('.lock-pill')) pill.classList.toggle('open', unlocked);
    for (const text of document.querySelectorAll('.lock-text'))
      text.textContent = unlocked ? tr('Unlocked', 'Đã mở khóa') : tr('Locked', 'Đã khóa');
  }

  #friendlyError(err: unknown): string {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError')
      return tr(
        `Cancelled or timed out. Press "${WORDS[this.#mode].go}" to try again.`,
        `Đã hủy hoặc hết thời gian. Bấm "${WORDS[this.#mode].go}" để thử lại.`,
      );
    if (name === 'InvalidStateError') return tr('This passkey is already registered.', 'Passkey này đã được đăng ký trước đó.');
    if (name === 'SecurityError')
      return tr(`Open the page at http://localhost:${location.port}`, `Hãy mở trang bằng http://localhost:${location.port}`);
    return err instanceof Error && err.message ? err.message : tr('Something went wrong', 'Có lỗi xảy ra');
  }

  /** The host shows that Windows Hello is waiting; only a failure opens the dialog, with its reason and "try again". */
  async #authenticateInHost(host: GateHost): Promise<void> {
    if (this.#busy) return;
    this.#mode = 'auth';
    host.asking(true);
    const problem = await this.#login();
    if (problem === null) return host.unlocked(this.#target);
    host.asking(false);
    this.#show('auth');
    this.#status(problem, 'error');
  }

  #unlocked(): void {
    this.#status(tr('Verified, opening…', 'Đã xác thực — đang mở…'), 'ok');
    this.#setLockPill(true);
    setTimeout(() => {
      if (!this.#host) return location.assign(this.#target);
      this.#dialog.close();
      this.#host.unlocked(this.#target);
    }, OPEN_DELAY_MS);
  }

  /** One Windows Hello ceremony: null = the session is open, else what went wrong. */
  async #login(): Promise<string | null> {
    this.#setBusy(true);
    try {
      const optionsJSON = await this.#api.loginOptions();
      await this.#api.loginVerify(await webauthn().startAuthentication({ optionsJSON }));
      return null;
    } catch (err) {
      return this.#friendlyError(err);
    } finally {
      this.#setBusy(false);
    }
  }

  async #authenticate(): Promise<void> {
    this.#status(tr(`Waiting for Windows Hello (type your PIN)… ${HELLO_HINT}`, `Đang chờ Windows Hello (nhập PIN)… ${HELLO_HINT}`));
    const problem = await this.#login();
    if (problem === null) this.#unlocked();
    else this.#status(problem, 'error');
  }

  async #register(): Promise<void> {
    const setupCode = $<HTMLInputElement>('setup-code').value.trim();
    if (!/^\d{6}$/.test(setupCode)) return this.#status(tr('The setup code has 6 digits.', 'Mã setup gồm 6 chữ số.'), 'error');
    this.#setBusy(true);
    this.#status(
      tr(
        `Waiting for Windows Hello to create the passkey (type your PIN)… ${HELLO_HINT}`,
        `Đang chờ Windows Hello tạo passkey (nhập PIN)… ${HELLO_HINT}`,
      ),
    );
    try {
      const optionsJSON = await this.#api.registerOptions(setupCode);
      await this.#api.registerVerify(await webauthn().startRegistration({ optionsJSON }));
      this.#unlocked();
    } catch (err) {
      this.#status(this.#friendlyError(err), 'error');
    } finally {
      this.#setBusy(false);
    }
  }
}
