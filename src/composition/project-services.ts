// Part of the composition root: the shortcuts to project folders (plans/04 Phase 1) — list, add, edit, remove, choose a
// folder, browse its files. Wiring only, kept apart from app-services.ts (size limit).
import type { AccountRepository } from '../application/ports/account-repository.ts';
import type { ClaudeSessionManager } from '../application/ports/claude-session-manager.ts';
import type { EventPublisher } from '../application/ports/event-bus.ts';
import type { FolderPicker } from '../application/ports/folder-picker.ts';
import type { LaunchLog } from '../application/ports/launch-log.ts';
import type { FileOpener } from '../application/ports/project-files.ts';
import type { ProjectFolders } from '../application/ports/project-folders.ts';
import type { ProjectRepository } from '../application/ports/project-repository.ts';
import { AddProject } from '../application/projects/add-project.ts';
import { BrowseProject } from '../application/projects/browse-project.ts';
import { PickProjectFolder } from '../application/projects/pick-project-folder.ts';
import { ProjectQueries } from '../application/projects/project-queries.ts';
import { RemoveProject } from '../application/projects/remove-project.ts';
import { UpdateProject } from '../application/projects/update-project.ts';
import { EntryFilter } from '../domain/project/entry-filter.ts';
import { loadAgentSetup } from '../infrastructure/claude-code/project-setup-files.ts';
import { fsProjectFiles, loadExcludedEntries } from '../infrastructure/project-files/fs-project-files.ts';

export interface ProjectServiceDeps {
  readonly projects: ProjectRepository;
  readonly folders: ProjectFolders;
  readonly launches: LaunchLog;
  readonly accounts: Pick<AccountRepository, 'findById'>;
  readonly events: EventPublisher;
  readonly shownSessions: Pick<ClaudeSessionManager, 'list'>;
  readonly folderPicker: FolderPicker;
  readonly fileOpener: FileOpener;
}

export function composeProjectServices(d: ProjectServiceDeps) {
  const { projects, folders, launches, accounts, events } = d;
  return {
    projectQueries: new ProjectQueries({ projects, folders, launches, accounts, sessions: d.shownSessions }),
    addProject: new AddProject({ projects, folders, events }),
    updateProject: new UpdateProject({ projects, folders, events }),
    removeProject: new RemoveProject({ projects, folders, events }),
    pickProjectFolder: new PickProjectFolder({ picker: d.folderPicker, folders }),
    browseProject: new BrowseProject({
      projects,
      folders,
      files: fsProjectFiles,
      opener: d.fileOpener,
      filter: new EntryFilter(loadExcludedEntries()),
      setup: loadAgentSetup(),
    }),
  };
}
