// Which folders can be a project, or be opened in a terminal: never the home folder or one above it, never a whole drive
// (Claude Code runs there without permission prompts, decision 92).
import fs from 'node:fs';
import path from 'node:path';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { homeDir } from './home-dir.ts';
import { pathKey } from './path-key.ts';

export function assertUsableProjectDir(dir: string, home: string = homeDir()): void {
  if (!dir || !path.isAbsolute(dir)) throw new DomainError('PROJECT_PATH_NOT_ABSOLUTE');
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new DomainError('PROJECT_DIR_NOT_FOUND', { dir });
  const resolved = path.resolve(dir);
  if (path.dirname(resolved) === resolved) throw new DomainError('PROJECT_DIR_IS_DRIVE_ROOT');
  if (`${pathKey(home)}/`.startsWith(`${pathKey(resolved)}/`)) throw new DomainError('PROJECT_DIR_IS_HOME'); // home, or a folder above it
}
