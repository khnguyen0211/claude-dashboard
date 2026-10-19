// Use case: rename a project, change its colour or pin, or point it to a moved folder (the only fix for a
// "missing" project). A new folder is checked like on add and must not belong to another project.
import { assertProjectAllowed, projectState } from '../../domain/project/project-policy.ts';
import { projectColor, projectName } from '../../domain/project/project.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';

export interface ProjectChanges {
  readonly name?: string | undefined;
  readonly path?: string | undefined;
  readonly color?: string | undefined;
  readonly pinned?: boolean | undefined;
}

export interface UpdateProjectDeps {
  readonly projects: ProjectRepository;
  readonly folders: Pick<ProjectFolders, 'inspect' | 'exists'>;
  readonly events: EventPublisher;
  readonly now?: () => Date;
}

export class UpdateProject {
  readonly #deps: UpdateProjectDeps;

  constructor(deps: UpdateProjectDeps) {
    this.#deps = deps;
  }

  execute(id: string, changes: ProjectChanges): void {
    const { projects, folders, events } = this.#deps;
    const project = projects.findById(id);
    if (!project) throw new DomainError('PROJECT_NOT_FOUND');
    assertProjectAllowed(projectState(folders.exists(project.path)), 'edit', project.path);
    let path = project.path;
    if (changes.path !== undefined) {
      const folder = folders.inspect(changes.path);
      const other = projects.findByPathKey(folder.pathKey);
      if (other && other.id !== id) throw new DomainError('PROJECT_ALREADY_ADDED', { name: other.name });
      path = folder.path;
    }
    const at = (this.#deps.now?.() ?? new Date()).toISOString();
    projects.save(
      project.with(
        {
          path,
          ...(changes.name !== undefined ? { name: projectName(changes.name) } : {}),
          ...(changes.color !== undefined ? { color: projectColor(changes.color) } : {}),
          ...(changes.pinned !== undefined ? { pinned: changes.pinned } : {}),
        },
        at,
      ),
    );
    events.publish({ type: 'ProjectUpdated', projectId: id });
  }
}
