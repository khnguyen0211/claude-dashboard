// HTML pieces of the setup map detail panel (paths, chips, item lists, settings summaries). Every dynamic
// value goes through esc(); KNOWLEDGE notes are static (trusted) HTML.
import { esc } from '../../shared/html-escape.ts';
import { KNOWLEDGE } from './setup-map-knowledge.ts';
import type { InstructionsFile, NamedItem, SettingsFile } from './setup-map-types.ts';

export const path = (p: string | null | undefined) => `<code class="sm-path">${esc(p)}</code>`;
export const section = (title: string, body: string) => (body ? `<h4>${title}</h4>${body}` : '');
export const chip = (text: string, tone = '') => `<span class="chip ${tone}">${esc(text)}</span>`;
export const note = (key: string) => KNOWLEDGE[key] ?? '';

export function itemList(items: readonly NamedItem[], empty = 'Không có'): string {
  if (!items.length) return `<p class="muted">${empty}</p>`;
  return `<ul class="sm-items">${items.map((i) => `<li><b>${esc(i.name)}</b>${i.description ? `<span>${esc(i.description)}</span>` : ''}</li>`).join('')}</ul>`;
}

export const instructionsFile = (f: InstructionsFile | null) =>
  f ? `<p>${path(f.path)} · ${f.lines} dòng</p>${f.headings.length ? `<p class="muted">Mục: ${esc(f.headings.join(' · '))}</p>` : ''}` : '';

export function settingsSummary(s: SettingsFile | null): string {
  if (!s) return '';
  if (s.invalid) return `<p>${path(s.path)} <span class="chip warn">JSON lỗi</span></p>`;
  const parts = [`Key: ${s.keys.map((k) => `<code>${esc(k)}</code>`).join(', ') || '—'}`];
  if (s.model) parts.push(`model: <code>${esc(s.model)}</code>`);
  if (s.permissions) parts.push(`permissions: ${s.permissions.allow} allow · ${s.permissions.deny} deny · ${s.permissions.ask} ask`);
  if (s.hooks.length) parts.push(`hooks: ${s.hooks.map((h) => `${esc(h.event)} (${h.count})`).join(', ')}`);
  if (s.autoMemoryDirectory) parts.push(`autoMemoryDirectory: ${path(s.autoMemoryDirectory)}`);
  return `<p>${path(s.path)}</p><ul class="sm-facts">${parts.map((p) => `<li>${p}</li>`).join('')}</ul>`;
}
