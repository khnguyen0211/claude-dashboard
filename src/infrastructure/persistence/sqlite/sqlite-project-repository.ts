// ProjectRepository in app.db (table `projects`). One row per folder (unique path_key).
import type { ProjectRepository } from '../../../application/ports/project-repository.ts';
import { Project, type ProjectColor } from '../../../domain/project/project.ts';
import { pathKey } from '../../system/path-key.ts';
import type { SqliteDatabase } from './sqlite-database.ts';

interface ProjectRow {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly color: string;
  readonly pinned: number;
  readonly created_at: string;
  readonly updated_at: string;
}

const toProject = (r: ProjectRow): Project =>
  new Project({
    id: r.id,
    name: r.name,
    path: r.path,
    color: r.color as ProjectColor,
    pinned: r.pinned === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  });

export class SqliteProjectRepository implements ProjectRepository {
  readonly #db: SqliteDatabase;

  constructor(db: SqliteDatabase) {
    this.#db = db;
  }

  findAll(): Project[] {
    return this.#db.all<ProjectRow>('SELECT * FROM projects ORDER BY created_at, id').map(toProject);
  }

  findById(id: string): Project | null {
    const row = this.#db.get<ProjectRow>('SELECT * FROM projects WHERE id = $id', { id });
    return row ? toProject(row) : null;
  }

  findByPathKey(key: string): Project | null {
    const row = this.#db.get<ProjectRow>('SELECT * FROM projects WHERE path_key = $key', { key });
    return row ? toProject(row) : null;
  }

  save(p: Project): void {
    this.#db.run(
      `INSERT INTO projects (id, name, path, path_key, color, pinned, created_at, updated_at)
       VALUES ($id, $name, $path, $key, $color, $pinned, $created, $updated)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, path = excluded.path, path_key = excluded.path_key,
         color = excluded.color, pinned = excluded.pinned, updated_at = excluded.updated_at`,
      {
        id: p.id,
        name: p.name,
        path: p.path,
        key: pathKey(p.path),
        color: p.color,
        pinned: p.pinned ? 1 : 0,
        created: p.createdAt,
        updated: p.updatedAt,
      },
    );
  }

  remove(id: string): void {
    this.#db.run('DELETE FROM projects WHERE id = $id', { id });
  }
}
