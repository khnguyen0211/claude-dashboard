// AgentSetup from data (project-setup-files.json): the names Claude Code and other agents look for in a project folder.
import fs from 'node:fs';
import type { AgentSetup, ReadBy, SetupPart } from '../../application/ports/agent-setup.ts';

interface ProjectSetupFiles {
  readonly readBy: Readonly<Record<string, ReadBy>>;
  readonly folder: string;
  readonly parts: readonly SetupPart[];
  readonly settings: readonly string[];
}

export function loadAgentSetup(file: URL = new URL('./project-setup-files.json', import.meta.url)): AgentSetup {
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as ProjectSetupFiles;
  const readBy = new Map(Object.entries(data.readBy));
  const settings = new Set(data.settings);
  return {
    readBy: (name) => readBy.get(name.toLowerCase()) ?? null,
    isSetupFolder: (name) => name.toLowerCase() === data.folder,
    parts: data.parts,
    isSettings: (name) => settings.has(name.toLowerCase()),
  };
}
