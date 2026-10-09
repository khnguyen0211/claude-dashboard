// Reads what one Claude Code scope contributes: a user config dir (~/.claude) or a
// project's .claude/ folder. Returns names, descriptions and counts only — never file
// contents, settings values or secrets (settings → key names, hook events, rule counts).
import fs from 'node:fs';
import path from 'node:path';
import { InvalidJsonFileError, readJsonIfExists } from '../../src/infrastructure/persistence/json-file.ts';

const MAX_DESCRIPTION = 240;

const isDir = (p) => {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
};
const visibleEntries = (dir) => (isDir(dir) ? fs.readdirSync(dir).filter((n) => !n.startsWith('.')).sort() : []);

/** `name` / `description` from a Markdown file's YAML frontmatter (single-line values). */
export function readFrontmatter(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8').slice(0, 8_000);
  } catch {
    return {};
  }
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!block) return {};
  const field = (key) => {
    const m = block[1].match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
    if (!m) return undefined;
    const value = m[1].trim().replace(/^(['"])(.*)\1$/, '$2').replace(/\\"/g, '"');
    return value.length > MAX_DESCRIPTION ? `${value.slice(0, MAX_DESCRIPTION - 1)}…` : value;
  };
  return { name: field('name'), description: field('description') };
}

/** Line count + top-level section headings of an instructions file (CLAUDE.md, AGENTS.md…). */
export function summarizeInstructionsFile(file) {
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  const headings = [...text.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1].trim()).slice(0, 12);
  return { path: file, lines: text.split(/\r?\n/).length, headings };
}

/** skills/<name>/SKILL.md */
export function listSkills(skillsDir) {
  return visibleEntries(skillsDir)
    .filter((name) => fs.existsSync(path.join(skillsDir, name, 'SKILL.md')))
    .map((name) => ({ name, description: readFrontmatter(path.join(skillsDir, name, 'SKILL.md')).description || '' }));
}

/** Folders under skills/ without SKILL.md — Claude Code does not load them as skills. */
export function listIgnoredSkillDirs(skillsDir) {
  return visibleEntries(skillsDir)
    .filter((name) => name !== 'synced' && isDir(path.join(skillsDir, name)) && !fs.existsSync(path.join(skillsDir, name, 'SKILL.md')));
}

/** Skills synced from claude.ai: skills/synced/<sync-id>/<name>/SKILL.md (deduped by name). */
export function listSyncedSkills(skillsDir) {
  const syncedDir = path.join(skillsDir, 'synced');
  const byName = new Map();
  for (const syncId of visibleEntries(syncedDir)) {
    for (const skill of listSkills(path.join(syncedDir, syncId))) if (!byName.has(skill.name)) byName.set(skill.name, skill);
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** agents/*.md, commands/*.md, output-styles/*.md */
function listMarkdownItems(dir) {
  return visibleEntries(dir)
    .filter((n) => n.endsWith('.md'))
    .map((n) => ({ name: n.slice(0, -3), description: readFrontmatter(path.join(dir, n)).description || '' }));
}

/** rules/**\/*.md, with whether each one is path-scoped (`paths:` frontmatter). */
function listRules(dir, prefix = '') {
  return visibleEntries(dir).flatMap((n) => {
    const full = path.join(dir, n);
    if (isDir(full)) return listRules(full, `${prefix}${n}/`);
    if (!n.endsWith('.md')) return [];
    const head = fs.readFileSync(full, 'utf8').slice(0, 2_000);
    return [{ name: `${prefix}${n}`, pathScoped: /^---[\s\S]*?^paths:/m.test(head) }];
  });
}

/** Settings file → key names, hook events and permission rule counts (no values). */
export function summarizeSettings(file) {
  let json;
  try {
    json = readJsonIfExists(file);
  } catch (err) {
    if (err instanceof InvalidJsonFileError) return { path: file, invalid: true, keys: [], hooks: [], permissions: null };
    throw err;
  }
  if (json === undefined) return null;
  const hooks = Object.entries(json.hooks || {}).map(([event, matchers]) => ({
    event,
    count: Array.isArray(matchers) ? matchers.reduce((n, m) => n + (m.hooks?.length || 0), 0) : 0,
  }));
  const p = json.permissions;
  return {
    path: file,
    keys: Object.keys(json),
    hooks,
    permissions: p ? { allow: p.allow?.length || 0, deny: p.deny?.length || 0, ask: p.ask?.length || 0 } : null,
    model: typeof json.model === 'string' ? json.model : null, // a model alias, not a secret
    autoMemoryDirectory: typeof json.autoMemoryDirectory === 'string' ? json.autoMemoryDirectory : null,
  };
}

/** Everything a scope folder (~/.claude or <project>/.claude) contributes. */
export function inspectScopeDir(claudeDir) {
  return {
    claudeDir,
    skills: listSkills(path.join(claudeDir, 'skills')),
    ignoredSkillDirs: listIgnoredSkillDirs(path.join(claudeDir, 'skills')),
    agents: listMarkdownItems(path.join(claudeDir, 'agents')),
    commands: listMarkdownItems(path.join(claudeDir, 'commands')),
    outputStyles: listMarkdownItems(path.join(claudeDir, 'output-styles')),
    rules: listRules(path.join(claudeDir, 'rules')),
    settings: summarizeSettings(path.join(claudeDir, 'settings.json')),
    settingsLocal: summarizeSettings(path.join(claudeDir, 'settings.local.json')),
  };
}
