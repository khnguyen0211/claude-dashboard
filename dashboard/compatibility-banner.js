// Banner when Claude Code on this machine does not match what the switch assumes
// (GET /api/system/compatibility). Locked switch = warning style + "Switch đang bị khoá";
// warnings only (e.g. a newer, unverified Claude Code version) = a quieter note. Hidden when all is well.
import { esc } from './html-escape.js';

export async function showCompatibilityBanner(el, api) {
  let report;
  try {
    report = await api('/api/system/compatibility');
  } catch {
    return; // the banner is informative only; the switch itself re-checks on the server
  }
  if (!report.issues.length) {
    el.hidden = true;
    return;
  }
  const title = report.switchAllowed ? 'Lưu ý về Claude Code' : 'Switch đang bị khoá để tránh mất token';
  el.classList.toggle('is-blocked', !report.switchAllowed);
  el.innerHTML = `<strong>${esc(title)}</strong><ul>${report.issues.map((i) => `<li>${esc(i.message)}</li>`).join('')}</ul>`;
  el.hidden = false;
}
