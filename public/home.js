// Home page: animated clock/background + app tiles gated by a platform passkey (Windows Hello).
// Each tile's data-target is the protected page to open after unlocking.
import { startClock } from './home-clock.js';
import { startEffects } from './home-effects.js';

const { startAuthentication, startRegistration, browserSupportsWebAuthn } = window.SimpleWebAuthnBrowser;
let targetUrl = '/manage/'; // set by the tile that opened the gate

const $ = (id) => document.getElementById(id);
const gate = $('gate');
let mode = 'auth'; // 'auth' | 'register'
let busy = false;

// ---- Clock + motion ----
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
startClock({ reducedMotion });
startEffects({ reducedMotion });

// ---- API ----
async function post(path, body = {}) {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}
const getStatus = () => fetch('/api/auth/status').then((r) => r.json());

function setLockPill(unlocked) {
  $('lock-pill').classList.toggle('open', unlocked);
  $('lock-text').textContent = unlocked ? 'Đã mở khóa' : 'Đã khóa';
}
getStatus().then((s) => setLockPill(s.authenticated)).catch(() => {});

// ---- Dialog UI ----
function setStatus(text, kind = '') {
  $('gate-status').textContent = text;
  $('gate-status').className = `gate-status ${kind}`;
}

function setBusy(on) {
  busy = on;
  $('gate-go').disabled = on;
  document.querySelector('.gate-icon').classList.toggle('busy', on);
}

function showMode(m) {
  mode = m;
  const reg = m === 'register';
  $('gate-title').textContent = reg ? 'Thiết lập passkey lần đầu' : 'Xác thực để tiếp tục';
  $('gate-text').textContent = reg
    ? 'Nhập mã setup đang hiện trong cửa sổ console của server. Sau đó Windows Hello sẽ tạo passkey cho trang này.'
    : 'Dùng Windows Hello của laptop (PIN, vân tay hoặc khuôn mặt) để mở Claude Management.';
  $('setup-form').hidden = !reg;
  $('gate-go').textContent = reg ? 'Đăng ký' : 'Xác thực';
  setStatus('');
}

const HELLO_HINT = 'Hộp thoại Windows Security có thể nằm sau cửa sổ trình duyệt — xem thanh taskbar.';

/** Windows Hello (PIN/biometric) must be available as a platform authenticator. */
async function platformAuthenticatorReady() {
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

function friendlyError(err) {
  if (err?.name === 'NotAllowedError') {
    return `Đã hủy hoặc hết thời gian. Bấm "${mode === 'register' ? 'Đăng ký' : 'Xác thực'}" để thử lại.`;
  }
  if (err?.name === 'InvalidStateError') return 'Passkey này đã được đăng ký trước đó.';
  if (err?.name === 'SecurityError') return `Hãy mở trang bằng http://localhost:${location.port}`;
  return err?.message || 'Có lỗi xảy ra';
}

async function unlocked() {
  setStatus('Đã xác thực — đang mở…', 'ok');
  setLockPill(true);
  setTimeout(() => (location.href = targetUrl), 350);
}

// ---- Passkey flows ----
async function authenticate() {
  setBusy(true);
  setStatus(`Đang chờ Windows Hello (nhập PIN)… ${HELLO_HINT}`);
  try {
    const optionsJSON = await post('/api/auth/login/options');
    const response = await startAuthentication({ optionsJSON });
    await post('/api/auth/login/verify', response);
    await unlocked();
  } catch (err) {
    setStatus(friendlyError(err), 'error');
  } finally {
    setBusy(false);
  }
}

async function register() {
  const setupCode = $('setup-code').value.trim();
  if (!/^\d{6}$/.test(setupCode)) return setStatus('Mã setup gồm 6 chữ số.', 'error');
  setBusy(true);
  setStatus(`Đang chờ Windows Hello tạo passkey (nhập PIN)… ${HELLO_HINT}`);
  try {
    const optionsJSON = await post('/api/auth/register/options', { setupCode });
    const response = await startRegistration({ optionsJSON });
    await post('/api/auth/register/verify', response);
    await unlocked();
  } catch (err) {
    setStatus(friendlyError(err), 'error');
  } finally {
    setBusy(false);
  }
}

async function openTile(tile) {
  targetUrl = tile.dataset.target;
  if (!browserSupportsWebAuthn()) {
    showMode('auth');
    gate.showModal();
    return setStatus('Trình duyệt này không hỗ trợ passkey.', 'error');
  }
  const status = await getStatus().catch(() => ({}));
  if (status.authenticated) return (location.href = targetUrl);
  showMode(status.registered ? 'auth' : 'register');
  gate.showModal();
  if (!(await platformAuthenticatorReady())) {
    return setStatus('Không tìm thấy Windows Hello. Vào Settings → Accounts → Sign-in options để đặt PIN.', 'error');
  }
  if (mode === 'auth') authenticate(); // open Windows Hello immediately
  else $('setup-code').focus();
}
document.querySelectorAll('.app-tile[data-target]').forEach((tile) => tile.addEventListener('click', () => openTile(tile)));

$('gate-go').addEventListener('click', () => (mode === 'register' ? register() : authenticate()));
$('setup-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!busy) register();
});
$('gate-cancel').addEventListener('click', () => gate.close());
