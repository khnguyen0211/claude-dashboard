// Use case: add a shortcut to a project folder. The folder must be usable (exists, not home or a drive
// root) and not added yet (one shortcut per folder, compared the Windows way). Nothing on disk changes.
import { PROJECT_COLORS, Project, projectColor, projectName, suggestedProjectName } from '../../domain/project/project.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';

export interface AddProjectInput {
  readonly path: string;
  /** Default: the folder's name. */
  readonly name?: string | undefined;
  readonly color?: string | undefined;
  readonly pinned?: boolean | undefined;
}

export interface AddProjectDeps {
  readonly projects: ProjectRepository;
  readonly folders: Pick<ProjectFolders, 'inspect'>;
  readonly events: EventPublisher;
  readonly newId?: () => string;
  readonly now?: () => Date;
}

const randomProjectId = () => `p-${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;

export class AddProject {
  readonly #deps: AddProjectDeps;

  constructor(deps: AddProjectDeps) {
    this.#deps = deps;
  }

  /** Returns the new project's id. */
  execute(input: AddProjectInput): string {
    const { projects, folders, events } = this.#deps;
    const folder = folders.inspect(input.path);
    const existing = projects.findByPathKey(folder.pathKey);
    if (existing) throw new DomainError('PROJECT_ALREADY_ADDED', { name: existing.name });
    const at = (this.#deps.now?.() ?? new Date()).toISOString();
    const project = new Project({
      id: (this.#deps.newId ?? randomProjectId)(),
      name: projectName(input.name?.trim() ? input.name : suggestedProjectName(folder.path)),
      path: folder.path,
      color: projectColor(input.color ?? PROJECT_COLORS[projects.findAll().length % PROJECT_COLORS.length]),
      pinned: Boolean(input.pinned),
      createdAt: at,
      updatedAt: at,
    });
    projects.save(project);
    events.publish({ type: 'ProjectAdded', projectId: project.id, path: project.path });
    return project.id;
  }
}
