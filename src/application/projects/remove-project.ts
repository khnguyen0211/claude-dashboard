// Use case: remove a project from the list. Only the shortcut goes (its launch history keeps the rows with
// no project); the folder, its files and Claude Code's conversations are never touched, so no Windows Hello
// is asked (decision 37).
import { assertProjectAllowed, projectState } from '../../domain/project/project-policy.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';

export interface RemoveProjectDeps {
  readonly projects: ProjectRepository;
  readonly folders: Pick<ProjectFolders, 'exists'>;
  readonly events: EventPublisher;
}

export class RemoveProject {
  readonly #deps: RemoveProjectDeps;

  constructor(deps: RemoveProjectDeps) {
    this.#deps = deps;
  }

  execute(id: string): void {
    const { projects, folders, events } = this.#deps;
    const project = projects.findById(id);
    if (!project) throw new DomainError('PROJECT_NOT_FOUND');
    assertProjectAllowed(projectState(folders.exists(project.path)), 'remove', project.path);
    projects.remove(id);
    events.publish({ type: 'ProjectRemoved', projectId: id });
  }
}
