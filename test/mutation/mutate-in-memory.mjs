// Preloaded into a test process: one source file is loaded with one line changed (MUTATE_FILE, MUTATE_LINE, MUTATE_TO). The file on
// disk is never touched: the owner's server may be running from it.
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const { MUTATE_FILE, MUTATE_LINE, MUTATE_TO } = process.env;
if (MUTATE_FILE) {
  const target = pathToFileURL(path.resolve(MUTATE_FILE)).href;
  registerHooks({
    load(url, context, nextLoad) {
      const loaded = nextLoad(url, context);
      if (url !== target) return loaded;
      const lines = String(loaded.source).split('\n');
      lines[Number(MUTATE_LINE) - 1] = MUTATE_TO;
      return { ...loaded, source: lines.join('\n') };
    },
  });
}
