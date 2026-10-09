// Dev mode: watches the frontend folders and reports which area changed. Editors save in bursts
// (temp file, rename, touch), so changes are debounced into one notification per area.
import fs from 'node:fs';

const DEBOUNCE_MS = 150;
/** Dotfiles, editor backups and atomic-write temp files are not real changes. */
const IGNORED_FILE = /(^|[\\/])\.|~$|\.tmp$/;

export function isIgnoredChange(file: string | null): boolean {
  return Boolean(file && IGNORED_FILE.test(file));
}

/**
 * @param dirsByArea   area name -> folder (missing folders are skipped)
 * @param onChanged    called once per changed area after the burst settles
 * @returns a function that stops watching
 */
export function watchFrontendFiles(dirsByArea: Readonly<Record<string, string>>, onChanged: (areas: string[]) => void): () => void {
  let timer: NodeJS.Timeout | undefined;
  const pending = new Set<string>();
  const watchers = Object.entries(dirsByArea)
    .filter(([, dir]) => fs.existsSync(dir))
    .map(([area, dir]) =>
      fs.watch(dir, { recursive: true }, (_event, file) => {
        if (isIgnoredChange(file)) return;
        pending.add(area);
        clearTimeout(timer);
        timer = setTimeout(() => {
          const areas = [...pending];
          pending.clear();
          onChanged(areas);
        }, DEBOUNCE_MS);
      }),
    );
  return () => {
    clearTimeout(timer);
    for (const w of watchers) w.close();
  };
}
