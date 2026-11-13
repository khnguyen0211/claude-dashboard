#!/usr/bin/env node
// Installs the cache guard into Claude Code at user level, so it works in every project:
//   copies the scripts to <claude dir>/hooks/cache-guard/ and adds two documented settings to <claude dir>/settings.json:
//   "statusLine" (only when none is set: someone else's status line is never overwritten) and one
//   hooks.UserPromptSubmit entry. Everything else in settings.json is kept as is; a backup is written first.
//
//   node scripts/cache-guard/install-cache-guard.mjs [--uninstall] [--dry-run] [--claude-dir <dir>]
//
// Rule 11 / criterion 1.7: write Claude Code's files only through documented settings (statusline, hooks docs).
import fs from 'node:fs';
import path from 'node:path';
import { claudeDir } from './cache-guard-state.mjs';

const FILES = ['cache-guard-rules.mjs', 'cache-guard-state.mjs', 'cache-guard-statusline.mjs', 'cache-guard-prompt-hook.mjs'];
const MARK = 'cache-guard'; // our commands all point into hooks/cache-guard/
const REFRESH_SECONDS = 60; // keeps the "còn N phút" countdown current while idle

const args = process.argv.slice(2);
const uninstall = args.includes('--uninstall');
const dryRun = args.includes('--dry-run');
const dirFlag = args.indexOf('--claude-dir');
const root = dirFlag >= 0 ? path.resolve(args[dirFlag + 1]) : claudeDir();
const target = path.join(root, 'hooks', 'cache-guard');
const settingsFile = path.join(root, 'settings.json');
// Forward slashes work for node on Windows and survive both bash and PowerShell quoting.
const command = (file) => `node "${path.join(target, file).replace(/\\/g, '/')}"`;
const isOurs = (cmd) => typeof cmd === 'string' && cmd.includes(`${MARK}/`);

function readSettings() {
  if (!fs.existsSync(settingsFile)) return {};
  return JSON.parse(fs.readFileSync(settingsFile, 'utf8')); // invalid JSON: stop rather than lose the owner's settings
}

/** Settings without any cache guard entry (empty groups and an empty hooks event removed). */
function withoutOurs(settings) {
  const next = structuredClone(settings);
  if (isOurs(next.statusLine?.command)) delete next.statusLine;
  const groups = next.hooks?.UserPromptSubmit;
  if (Array.isArray(groups)) {
    const kept = groups
      .map((g) => ({ ...g, hooks: (g.hooks ?? []).filter((h) => !isOurs(h.command)) }))
      .filter((g) => g.hooks.length);
    if (kept.length) next.hooks.UserPromptSubmit = kept;
    else delete next.hooks.UserPromptSubmit;
    if (!Object.keys(next.hooks).length) delete next.hooks;
  }
  return next;
}

function withOurs(settings, notes) {
  const next = withoutOurs(settings);
  if (next.statusLine) {
    notes.push(`Đã có statusLine khác ("${next.statusLine.command}"): giữ nguyên, không cài thanh trạng thái.`);
    notes.push('Hook vẫn cần dữ liệu từ thanh trạng thái của cache guard: thiếu nó thì hook luôn cho qua.');
  } else {
    next.statusLine = { type: 'command', command: command('cache-guard-statusline.mjs'), refreshInterval: REFRESH_SECONDS };
  }
  next.hooks ??= {};
  next.hooks.UserPromptSubmit = [
    ...(next.hooks.UserPromptSubmit ?? []),
    { hooks: [{ type: 'command', command: command('cache-guard-prompt-hook.mjs') }] },
  ];
  return next;
}

const notes = [];
const before = readSettings();
const after = uninstall ? withoutOurs(before) : withOurs(before, notes);
const changed = JSON.stringify(before) !== JSON.stringify(after);

if (dryRun) {
  console.log(`[dry-run] ${uninstall ? 'Gỡ' : 'Cài'} cache guard tại ${root}`);
  console.log(JSON.stringify(after, null, 2));
} else {
  if (uninstall) {
    fs.rmSync(target, { recursive: true, force: true });
  } else {
    fs.mkdirSync(target, { recursive: true });
    for (const file of FILES) fs.copyFileSync(path.join(import.meta.dirname, file), path.join(target, file));
  }
  if (changed) {
    fs.mkdirSync(root, { recursive: true });
    if (fs.existsSync(settingsFile)) fs.copyFileSync(settingsFile, `${settingsFile}.before-cache-guard`);
    fs.writeFileSync(settingsFile, `${JSON.stringify(after, null, 2)}\n`);
  }
  console.log(`${uninstall ? 'Đã gỡ' : 'Đã cài'} cache guard tại ${root}${changed ? '' : ' (settings.json không đổi)'}.`);
  if (!uninstall) console.log('Mở session Claude Code mới (hoặc gõ /hooks để kiểm tra) để bắt đầu dùng.');
}
for (const note of notes) console.log(`Lưu ý: ${note}`);
