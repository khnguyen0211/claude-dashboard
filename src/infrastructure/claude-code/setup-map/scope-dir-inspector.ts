// Everything one scope folder (~/.claude or <project>/.claude) contributes, driven by the
// COMPONENT_KINDS registry. Names, descriptions and counts only.
import path from 'node:path';
import { COMPONENT_KINDS, listSkills, visibleEntries, type NamedItem } from './component-kinds.ts';

export type ScopeSnapshot = { readonly claudeDir: string } & Readonly<Record<string, unknown>>;

export function inspectScopeDir(claudeDir: string): ScopeSnapshot {
  return { claudeDir, ...Object.fromEntries(COMPONENT_KINDS.map((kind) => [kind.key, kind.inspect(claudeDir)])) };
}

/** True when any kind present in the scope is configuration (not e.g. ignored folders). */
export function scopeHasConfig(scope: ScopeSnapshot): boolean {
  return COMPONENT_KINDS.some((kind) => kind.isConfig(scope[kind.key]));
}

/** Skills synced from claude.ai: skills/synced/<sync-id>/<name>/SKILL.md (deduped by name). */
export function listSyncedSkills(skillsDir: string): NamedItem[] {
  const syncedDir = path.join(skillsDir, 'synced');
  const byName = new Map<string, NamedItem>();
  for (const syncId of visibleEntries(syncedDir)) {
    for (const skill of listSkills(path.join(syncedDir, syncId))) if (!byName.has(skill.name)) byName.set(skill.name, skill);
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}
