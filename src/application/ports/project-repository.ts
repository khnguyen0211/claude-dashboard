// Saved projects (app.db). Identity of a folder is its path key (Windows-style comparison).
import type { Project } from '../../domain/project/project.ts';

export interface ProjectRepository {
  findAll(): Project[];
  findById(id: string): Project | null;
  /** The project whose folder compares equal to `pathKey`, if any. */
  findByPathKey(pathKey: string): Project | null;
  /** Insert or replace (by id). */
  save(project: Project): void;
  remove(id: string): void;
}
