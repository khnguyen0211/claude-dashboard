// Which transcript files may belong to a project folder (Claude Code docs, "Where transcripts are stored",
// checked with 2.1.304): <projectsDir>/<slug>/<session-id>.jsonl, slug = the working directory with every
// non-alphanumeric character replaced by "-", over 200 characters cut and given a hash suffix.
// A sub-folder's slug starts with "<project slug>-"; so does a sibling's ("C:\a\b-c" for "C:\a\b"), and the
// slug loses the difference between "\" and "-": the index decides ownership from the cwd the transcript
// records, never from the folder name. Only stats here, nothing is read.
import fs from 'node:fs';
import path from 'node:path';
import type { TranscriptFile } from '../../../application/ports/transcript-store.ts';
import { projectSlug } from '../claude-project-dirs.ts';

const MAX_SLUG = 200;
const TRANSCRIPT_NAME = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/i;

/** True for the slug folder of `slug` itself or of a folder whose path starts with it. */
function mayHold(name: string, slug: string): boolean {
  const lower = name.toLowerCase();
  if (slug.length > MAX_SLUG) return lower.startsWith(`${slug.slice(0, MAX_SLUG)}-`);
  return lower === slug || lower.startsWith(`${slug}-`);
}

async function transcriptsIn(dir: string): Promise<TranscriptFile[]> {
  const names = await fs.promises.readdir(dir).catch(() => [] as string[]);
  const files = await Promise.all(
    names.map(async (name) => {
      const sessionId = TRANSCRIPT_NAME.exec(name)?.[1];
      if (!sessionId) return null; // agent-*.jsonl (old subagent logs), *.from-<label> parked copies, folders
      const file = path.join(dir, name);
      const st = await fs.promises.stat(file).catch(() => null);
      return st?.isFile() ? { sessionId: sessionId.toLowerCase(), file, size: st.size, mtimeMs: st.mtimeMs } : null;
    }),
  );
  return files.filter((f): f is TranscriptFile => f !== null);
}

/** Transcripts in the slug folders of `folder` and of every folder whose path starts with it. */
export async function listTranscripts(projectsDir: string, folder: string): Promise<TranscriptFile[]> {
  const slug = projectSlug(folder).toLowerCase();
  const entries = await fs.promises.readdir(projectsDir, { withFileTypes: true }).catch(() => [] as fs.Dirent[]);
  const dirs = entries.filter((e) => e.isDirectory() && mayHold(e.name, slug)).map((e) => path.join(projectsDir, e.name));
  return (await Promise.all(dirs.map(transcriptsIn))).flat();
}
