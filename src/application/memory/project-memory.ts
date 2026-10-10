// Use cases of project-shared memory. Turning it on or off changes a project's Claude Code settings,
// so both need a fresh Windows Hello assertion bound to "memory-<action>:<projectId>".
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { ConfigOwner, ProjectMemoryFiles, ProjectMemoryStatus, ProjectRegistry } from '../ports/project-memory.ts';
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
  readonly #d: ProjectMemoryDeps;

  constructor(deps: ProjectMemoryDeps) {
    this.#d = deps;
  }

  status(dir: string): ProjectMemoryStatus {
    return this.#d.files.status(this.#d.files.locate(dir), this.#d.owner());
  }

  async enable(dir: string, assertion: unknown) {
    const root = this.#d.files.locate(dir);
    const before = this.#d.files.status(root, this.#d.owner());
    await this.#d.stepUp.verify(assertion, stepUpPurpose('memory-enable', before.id));
    const result = this.#d.files.enable(root, this.#d.owner());
    this.#d.registry.add(root);
    this.#d.events.publish({ type: 'ProjectMemoryChanged', projectRoot: root, enabled: true });
    return { ...this.#d.files.status(root, this.#d.owner()), ...result };
  }

  async disable(dir: string, assertion: unknown): Promise<ProjectMemoryStatus> {
    const root = this.#d.files.locate(dir);
    const before = this.#d.files.status(root, this.#d.owner());
    if (!before.enabled) throw new DomainError('PROJECT_MEMORY_NOT_ENABLED'); // refused before asking Windows Hello
    await this.#d.stepUp.verify(assertion, stepUpPurpose('memory-disable', before.id));
    this.#d.files.disable(root);
    this.#d.registry.remove(root);
    this.#d.events.publish({ type: 'ProjectMemoryChanged', projectRoot: root, enabled: false });
    return this.#d.files.status(root, this.#d.owner());
  }

  /** Known projects (enabled from here, or ever opened in Claude Code): enabled ones + suggestions. */
  listKnown(): { enabled: ProjectMemoryStatus[]; suggestions: string[] } {
    const roots = new Map<string, string>();
    for (const folder of [...this.#d.registry.list(), ...this.#d.files.launchedFolders()]) {
      let root: string;
      try {
        root = this.#d.files.locate(folder); // also skips folders that no longer exist
      } catch {
        continue;
      }
      const key = root.toLowerCase().replace(/\\/g, '/');
      if (!roots.has(key)) roots.set(key, root); // first spelling wins: the registry's, as it was enabled
    }
    const enabled: ProjectMemoryStatus[] = [];
    const suggestions: string[] = [];
    for (const root of roots.values()) {
      const status = this.#d.files.status(root, this.#d.owner());
      if (status.enabled) enabled.push(status);
      else suggestions.push(root);
    }
    enabled.sort((a, b) => a.root.localeCompare(b.root));
    suggestions.sort((a, b) => a.localeCompare(b));
    return { enabled, suggestions };
  }
}
