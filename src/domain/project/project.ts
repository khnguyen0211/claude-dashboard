// A project = the owner's shortcut to a folder where Claude Code is opened. Only the dashboard's own facts
// (name, folder, colour, pin); everything about the folder (exists, git branch, conversations) is read
// elsewhere, never stored. Immutable: changes return a new Project. Its name is shown, never put in a command.
import { DomainError } from '../shared/domain-error.ts';

/** The six colours a project can take (the UI has a swatch for each). */
export const PROJECT_COLORS = ['#c96442', '#3d6fd1', '#2f9e6e', '#8f5fd6', '#d6a12f', '#d64f7f'] as const;
export type ProjectColor = (typeof PROJECT_COLORS)[number];

const MAX_NAME = 60;
const PROJECT_ID = /^p-[0-9a-f]{8}$/;

export const isProjectId = (id: unknown): id is string => typeof id === 'string' && PROJECT_ID.test(id);

/** Trimmed name; PROJECT_NAME_INVALID when empty or longer than 60 characters. */
export function projectName(raw: unknown): string {
  const name = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  if (!name || [...name].length > MAX_NAME) throw new DomainError('PROJECT_NAME_INVALID');
  return name;
}

export function projectColor(raw: unknown): ProjectColor {
  const color = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (!(PROJECT_COLORS as readonly string[]).includes(color)) throw new DomainError('PROJECT_COLOR_INVALID');
  return color as ProjectColor;
}

/** "my-app" / "C:\work\my-app" -> "my-app": the name the add form proposes. */
export const suggestedProjectName = (folder: string): string =>
  folder
    .replace(/[\\/]+$/, '')
    .split(/[\\/]/)
    .pop() || folder;

export interface ProjectFields {
  readonly id: string;
  readonly name: string;
  /** Absolute folder, as the owner chose it. */
  readonly path: string;
  readonly color: ProjectColor;
  readonly pinned: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export class Project implements ProjectFields {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly color: ProjectColor;
  readonly pinned: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;

  constructor(fields: ProjectFields) {
    if (!isProjectId(fields.id)) throw new Error(`invalid project id: ${JSON.stringify(fields.id)}`);
    this.id = fields.id;
    this.name = projectName(fields.name);
    this.path = fields.path;
    this.color = projectColor(fields.color);
    this.pinned = fields.pinned;
    this.createdAt = fields.createdAt;
    this.updatedAt = fields.updatedAt;
  }

  /** A copy with some fields changed, stamped `at`. */
  with(changes: Partial<Pick<ProjectFields, 'name' | 'path' | 'color' | 'pinned'>>, at: string): Project {
    return new Project({ ...this, ...changes, updatedAt: at });
  }
}
