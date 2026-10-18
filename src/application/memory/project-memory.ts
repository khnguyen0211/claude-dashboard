// Use cases of project-shared memory. Turning it on or off changes a project's Claude Code settings,
// so both need a fresh Windows Hello assertion bound to "memory-<action>:<projectId>".
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type {
  ConfigOwner,
  ProjectMemoryEnabled,
  ProjectMemoryFiles,
  ProjectMemoryStatus,
  ProjectRegistry,
} from '../ports/project-memory.ts';
import type { StepUpVerifier } from '../ports/step-up.ts';
import { stepUpPurpose } from '../../domain/shared/step-up-purpose.ts';

export interface ProjectMemoryDeps {
  readonly files: ProjectMemoryFiles;
  readonly registry: ProjectRegistry;
  readonly owner: () => ConfigOwner;
  readonly stepUp: StepUpVerifier;
  readonly events: EventPublisher;
}

export class ProjectMemory {
  readonly #deps: ProjectMemoryDeps;

  constructor(deps: ProjectMemoryDeps) {
    this.#deps = deps;
  }

  status(dir: string): ProjectMemoryStatus {
    return this.#deps.files.status(this.#deps.files.locate(dir), this.#deps.owner());
  }

  async enable(dir: string, assertion: unknown): Promise<ProjectMemoryEnabled> {
    const root = this.#deps.files.locate(dir);
    const before = this.#deps.files.status(root, this.#deps.owner());
    await this.#deps.stepUp.verify(assertion, stepUpPurpose('memory-enable', before.id));
    const result = this.#deps.files.enable(root, this.#deps.owner());
    this.#deps.registry.add(root);
    this.#deps.events.publish({ type: 'ProjectMemoryChanged', projectRoot: root, enabled: true });
    return { ...this.#deps.files.status(root, this.#deps.owner()), ...result };
  }

  async disable(dir: string, assertion: unknown): Promise<ProjectMemoryStatus> {
    const root = this.#deps.files.locate(dir);
    const before = this.#deps.files.status(root, this.#deps.owner());
    if (!before.enabled) throw new DomainError('PROJECT_MEMORY_NOT_ENABLED'); // refused before asking Windows Hello
    await this.#deps.stepUp.verify(assertion, stepUpPurpose('memory-disable', before.id));
    this.#deps.files.disable(root);
    this.#deps.registry.remove(root);
    this.#deps.events.publish({ type: 'ProjectMemoryChanged', projectRoot: root, enabled: false });
    return this.#deps.files.status(root, this.#deps.owner());
  }

  /** Known projects (enabled from here, or ever opened in Claude Code): enabled ones + suggestions. */
  listKnown(): { enabled: ProjectMemoryStatus[]; suggestions: string[] } {
    const { files, registry } = this.#deps;
    const owner = this.#deps.owner();
    const byId = new Map<string, ProjectMemoryStatus>(); // status.id: same project whatever the path spelling
    for (const folder of [...registry.list(), ...files.launchedFolders()]) {
      let root: string;
      try {
        root = files.locate(folder); // also skips folders that no longer exist
      } catch {
        continue;
      }
      const status = files.status(root, owner);
      if (!byId.has(status.id)) byId.set(status.id, status); // first spelling wins: the registry's, as it was enabled
    }
    const enabled: ProjectMemoryStatus[] = [];
    const suggestions: string[] = [];
    for (const status of byId.values()) {
      if (status.enabled) enabled.push(status);
      else suggestions.push(status.root);
    }
    enabled.sort((a, b) => a.root.localeCompare(b.root));
    suggestions.sort((a, b) => a.localeCompare(b));
    return { enabled, suggestions };
  }
}
