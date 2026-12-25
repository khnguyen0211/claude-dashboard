// The skills in .claude/skills (docs/signature-experience.md) are handed to other projects: each one says when to use it, points only to
// files it brings along, and its starter passes its own checker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SKILLS = path.resolve(import.meta.dirname, '..', '..', '..', '.claude', 'skills');
const names = fs.readdirSync(SKILLS);
const read = (...parts: string[]): string => fs.readFileSync(path.join(SKILLS, ...parts), 'utf8');

test('every skill has a name, says when to use it, and stays short', () => {
  assert.ok(names.length >= 4);
  for (const name of names) {
    const text = read(name, 'SKILL.md');
    const [, head = ''] = text.split('---\n');
    assert.match(head, new RegExp(`^name: ${name}$`, 'm'));
    const about = head.match(/^description: (.+)$/m)?.[1] ?? '';
    assert.ok(about.includes('Use ') && about.length <= 1024, `${name}: ${about.length} characters`);
    assert.ok(text.split('\n').length < 200, name);
  }
});

test('the files a skill names are in it; nothing points back into this repo', () => {
  for (const name of names) {
    const files = fs.readdirSync(path.join(SKILLS, name), { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll(path.sep, '/'));
    for (const doc of files.filter((f) => f.endsWith('.md')))
      for (const [, ref = ''] of read(name, doc).matchAll(/`((?:references|assets|scripts)\/[\w./-]+?)\/?`/g))
        assert.ok(files.includes(ref), `${name}/${doc}: ${ref}`);
    for (const code of files.filter((f) => /\.(m?js|ts|html|css)$/.test(f)))
      assert.doesNotMatch(read(name, code), /\(plan \d|web\/(admin|scenery|shared)|test\/unit/, `${name}/${code}`);
  }
});

test('the starters pass their own checkers', () => {
  for (const script of ['browser-made-music/scripts/check-scores.mjs', 'seasonal-theme-packs/scripts/check-packs.mjs']) {
    const said = execFileSync(process.execPath, [path.join(SKILLS, script)], { encoding: 'utf8' });
    assert.match(said, /✔/, script);
    assert.doesNotMatch(said, /✖/, script);
  }
});
