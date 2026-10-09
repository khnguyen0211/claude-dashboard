// What a Claude Code scope folder (~/.claude or <project>/.claude) can contribute, one entry per kind
// of component. Adding a kind = adding one entry here: the scope inspector, "does this project have
// its own config" and the JSON for the setup map all follow (plan 02 §3.5, Strategy + Registry).
import fs from 'node:fs';
import path from 'node:path';
import { readJsonIfExists, InvalidJsonFileError } from '../../persistence/json-file.ts';
import { readFrontmatter } from './markdown-meta.ts';

export interface NamedItem {
  readonly name: string;
  readonly description: string;
}

export interface RuleItem {
  readonly name: string;
  /** Has `paths:` frontmatter (loaded only for matching files). */
  readonly pathScoped: boolean;
}

/** Key names, hook events and permission rule counts of a settings file: never values. */
export interface SettingsSummary {
  readonly path: string;
  readonly invalid?: true;
  readonly keys: string[];
  readonly hooks: Array<{ event: string; count: number }>;
  readonly permissions: { allow: number; deny: number; ask: number } | null;
  readonly model?: string | null;
  readonly autoMemoryDirectory?: string | null;
}

export interface ComponentKind<T> {
  /** Key in the scope JSON (the dashboard reads these names). */
  readonly key: string;
  readonly inspect: (claudeDir: string) => T;
  /** Whether this kind, when present, means the scope adds configuration of its own. */
  readonly isConfig: (value: T) => boolean;
}

const isDir = (p: string) => {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
};
export const visibleEntries = (dir: string): string[] =>
  isDir(dir)
    ? fs
        .readdirSync(dir)
        .filter((n) => !n.startsWith('.'))
        .sort()
    : [];
const nonEmpty = (items: readonly unknown[]) => items.length > 0;

/** skills/<name>/SKILL.md */
export function listSkills(skillsDir: string): NamedItem[] {
  return visibleEntries(skillsDir)
    .filter((name) => fs.existsSync(path.join(skillsDir, name, 'SKILL.md')))
    .map((name) => ({ name, description: readFrontmatter(path.join(skillsDir, name, 'SKILL.md')).description || '' }));
}

/** Folders under skills/ without SKILL.md: Claude Code does not load them as skills. */
function listIgnoredSkillDirs(skillsDir: string): string[] {
  return visibleEntries(skillsDir).filter(
    (name) => name !== 'synced' && isDir(path.join(skillsDir, name)) && !fs.existsSync(path.join(skillsDir, name, 'SKILL.md')),
  );
}

/** agents/*.md, commands/*.md, output-styles/*.md */
function listMarkdownItems(dir: string): NamedItem[] {
  return visibleEntries(dir)
    .filter((n) => n.endsWith('.md'))
    .map((n) => ({ name: n.slice(0, -3), description: readFrontmatter(path.join(dir, n)).description || '' }));
}

/** rules/**\/*.md */
function listRules(dir: string, prefix = ''): RuleItem[] {
  return visibleEntries(dir).flatMap((n): RuleItem[] => {
    const full = path.join(dir, n);
    if (isDir(full)) return listRules(full, `${prefix}${n}/`);
    if (!n.endsWith('.md')) return [];
    const head = fs.readFileSync(full, 'utf8').slice(0, 2_000);
    return [{ name: `${prefix}${n}`, pathScoped: /^---[\s\S]*?^paths:/m.test(head) }];
  });
}

export function summarizeSettings(file: string): SettingsSummary | null {
  let json: Record<string, unknown> | undefined;
  try {
    json = readJsonIfExists(file) as Record<string, unknown> | undefined;
  } catch (err) {
    if (err instanceof InvalidJsonFileError) return { path: file, invalid: true, keys: [], hooks: [], permissions: null };
    throw err;
  }
  if (json === undefined) return null;
  const hooks = Object.entries((json.hooks as Record<string, unknown>) || {}).map(([event, matchers]) => ({
    event,
    count: Array.isArray(matchers) ? matchers.reduce((n: number, m: { hooks?: unknown[] }) => n + (m.hooks?.length || 0), 0) : 0,
  }));
  const p = json.permissions as { allow?: unknown[]; deny?: unknown[]; ask?: unknown[] } | undefined;
  return {
    path: file,
    keys: Object.keys(json),
    hooks,
    permissions: p ? { allow: p.allow?.length || 0, deny: p.deny?.length || 0, ask: p.ask?.length || 0 } : null,
    model: typeof json.model === 'string' ? json.model : null, // a model alias, not a secret
    autoMemoryDirectory: typeof json.autoMemoryDirectory === 'string' ? json.autoMemoryDirectory : null,
  };
}

/** In the order the setup map JSON lists them. */
export const COMPONENT_KINDS: ReadonlyArray<ComponentKind<unknown>> = [
  { key: 'skills', inspect: (d) => listSkills(path.join(d, 'skills')), isConfig: nonEmpty },
  { key: 'ignoredSkillDirs', inspect: (d) => listIgnoredSkillDirs(path.join(d, 'skills')), isConfig: () => false },
  { key: 'agents', inspect: (d) => listMarkdownItems(path.join(d, 'agents')), isConfig: nonEmpty },
  { key: 'commands', inspect: (d) => listMarkdownItems(path.join(d, 'commands')), isConfig: nonEmpty },
  { key: 'outputStyles', inspect: (d) => listMarkdownItems(path.join(d, 'output-styles')), isConfig: nonEmpty },
  { key: 'rules', inspect: (d) => listRules(path.join(d, 'rules')), isConfig: nonEmpty },
  { key: 'settings', inspect: (d) => summarizeSettings(path.join(d, 'settings.json')), isConfig: Boolean },
  { key: 'settingsLocal', inspect: (d) => summarizeSettings(path.join(d, 'settings.local.json')), isConfig: Boolean },
] as ReadonlyArray<ComponentKind<unknown>>;
