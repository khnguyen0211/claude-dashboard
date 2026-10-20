// The passkey gate of the home page: an app tile opens its protected page; without a session the gate
// asks Windows Hello first (log in), or registers the first passkey with the setup code the server
// printed in its console.
import type { ApiClient } from '../shared/api-client.ts';
import { webauthn } from '../shared/webauthn-browser.ts';

type GateMode = 'auth' | 'register';

const HELLO_HINT = 'Hộp thoại Windows Security có thể nằm sau cửa sổ trình duyệt — xem thanh taskbar.';
const OPEN_DELAY_MS = 350; // let "Đã xác thực" show before leaving

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Windows Hello (PIN/biometric) must be available as a platform authenticator. */
async function platformAuthenticatorReady(): Promise<boolean> {
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export class PasskeyGate {
  readonly #api: ApiClient;
  readonly #dialog = $<HTMLDialogElement>('gate');
  #mode: GateMode = 'auth';
  #busy = false;
  #target = '/manage/';

  constructor(api: ApiClient) {
    this.#api = api;
    $('gate-go').addEventListener('click', () => void (this.#mode === 'register' ? this.#register() : this.#authenticate()));
    $('setup-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!this.#busy) void this.#register();
    });
    $('gate-cancel').addEventListener('click', () => this.#dialog.close());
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
      return this.#status('Trình duyệt này không hỗ trợ passkey.', 'error');
    }
    const status = await this.#api.authStatus().catch(() => null);
    if (status?.authenticated) return location.assign(target);
    this.#show(status?.registered ? 'auth' : 'register');
    if (!(await platformAuthenticatorReady())) {
      return this.#status('Không tìm thấy Windows Hello. Vào Settings → Accounts → Sign-in options để đặt PIN.', 'error');
    }
    if (this.#mode === 'auth')
      await this.#authenticate(); // open Windows Hello immediately
    else $('setup-code').focus();
  }

  #show(mode: GateMode): void {
    this.#mode = mode;
    const reg = mode === 'register';
    $('gate-title').textContent = reg ? 'Thiết lập passkey lần đầu' : 'Xác thực để tiếp tục';
    $('gate-text').textContent = reg
      ? 'Nhập mã setup đang hiện trong cửa sổ console của server. Sau đó Windows Hello sẽ tạo passkey cho trang này.'
      : 'Dùng Windows Hello của laptop (PIN, vân tay hoặc khuôn mặt) để mở Claude Management.';
    $('setup-form').hidden = !reg;
    $('gate-go').textContent = reg ? 'Đăng ký' : 'Xác thực';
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
    for (const text of document.querySelectorAll('.lock-text')) text.textContent = unlocked ? 'Đã mở khóa' : 'Đã khóa';
  }

  #friendlyError(err: unknown): string {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError')
      return `Đã hủy hoặc hết thời gian. Bấm "${this.#mode === 'register' ? 'Đăng ký' : 'Xác thực'}" để thử lại.`;
    if (name === 'InvalidStateError') return 'Passkey này đã được đăng ký trước đó.';
    if (name === 'SecurityError') return `Hãy mở trang bằng http://localhost:${location.port}`;
    return err instanceof Error && err.message ? err.message : 'Có lỗi xảy ra';
  }

  async #unlocked(): Promise<void> {
    this.#status('Đã xác thực — đang mở…', 'ok');
    this.#setLockPill(true);
    setTimeout(() => location.assign(this.#target), OPEN_DELAY_MS);
  }

  async #authenticate(): Promise<void> {
    this.#setBusy(true);
    this.#status(`Đang chờ Windows Hello (nhập PIN)… ${HELLO_HINT}`);
    try {
      const optionsJSON = await this.#api.loginOptions();
      await this.#api.loginVerify(await webauthn().startAuthentication({ optionsJSON }));
      await this.#unlocked();
    } catch (err) {
      this.#status(this.#friendlyError(err), 'error');
    } finally {
      this.#setBusy(false);
    }
  }

  async #register(): Promise<void> {
    const setupCode = $<HTMLInputElement>('setup-code').value.trim();
    if (!/^\d{6}$/.test(setupCode)) return this.#status('Mã setup gồm 6 chữ số.', 'error');
    this.#setBusy(true);
    this.#status(`Đang chờ Windows Hello tạo passkey (nhập PIN)… ${HELLO_HINT}`);
    try {
      const optionsJSON = await this.#api.registerOptions(setupCode);
      await this.#api.registerVerify(await webauthn().startRegistration({ optionsJSON }));
      await this.#unlocked();
    } catch (err) {
      this.#status(this.#friendlyError(err), 'error');
    } finally {
      this.#setBusy(false);
    }
  }
}
