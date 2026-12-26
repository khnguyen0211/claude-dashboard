// Which files of a project folder agents read, as the Source and Harness tabs need it. The names are Claude Code's business:
// data of its layer (project-setup-files.json), so a new kind of file is added in one place.

export type ReadBy = 'claude' | 'agents';
/** The kinds of things Claude Code's own folder in a project holds. */
export type SetupPart = 'rules' | 'skills' | 'agents' | 'commands';

export interface AgentSetup {
  /** Who reads an entry of the project's root called `name`; null = nobody in particular. */
  readBy(name: string): ReadBy | null;
  /** Is this root folder the one that holds Claude Code's own setup of the project? */
  isSetupFolder(name: string): boolean;
  /** In the order they are shown. */
  readonly parts: readonly SetupPart[];
  /** Is this file of that folder one of its settings files? */
  isSettings(name: string): boolean;
}
