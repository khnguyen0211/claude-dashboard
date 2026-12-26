// Committed snapshots of what the app does today (plan 18 §4): a refactor that changes one by accident turns a test red.
//   CAD_UPDATE_SNAPSHOTS=1 npm test     writes them again; the commit then says which entry of the closed list of allowed
//   changes it is (plans/18-hardening-and-refactor/requirements.md §4).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.resolve(import.meta.dirname, '..', 'snapshots');

export function matchSnapshot(name, actual) {
  const file = path.join(DIR, `${name}.json`);
  const text = `${JSON.stringify(actual, null, 1)}\n`;
  if (process.env.CAD_UPDATE_SNAPSHOTS === '1') {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(file, text);
    return;
  }
  assert.ok(fs.existsSync(file), `no snapshot ${name}: run once with CAD_UPDATE_SNAPSHOTS=1`);
  assert.deepEqual(JSON.parse(text), JSON.parse(fs.readFileSync(file, 'utf8')), `snapshot ${name} changed`);
}

/**
 * The shape of a JSON value: field names and types, not the values (times, ids and paths differ on every run). A list is the
 * shape of its items together; a field some items lack is marked "?".
 */
export function shapeOf(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return value.length ? [value.map(shapeOf).reduce(merged)] : [];
  if (typeof value !== 'object') return typeof value;
  return Object.fromEntries(Object.keys(value).sort().map((k) => [k, shapeOf(value[k])]));
}

const isMap = (s) => typeof s === 'object' && !Array.isArray(s);
function merged(a, b) {
  if (JSON.stringify(a) === JSON.stringify(b)) return a;
  if (isMap(a) && isMap(b)) {
    const plain = (k) => k.replace(/\?$/, '');
    const names = [...new Set([...Object.keys(a), ...Object.keys(b)].map(plain))].sort();
    const of = (s, k) => s[k] ?? s[`${k}?`];
    return Object.fromEntries(names.map((k) => {
      const both = k in a && k in b;
      const v = of(a, k) !== undefined && of(b, k) !== undefined ? merged(of(a, k), of(b, k)) : (of(a, k) ?? of(b, k));
      return [both ? k : `${k}?`, v];
    }));
  }
  if (Array.isArray(a) && Array.isArray(b)) return a.length && b.length ? [merged(a[0], b[0])] : a.length ? a : b;
  const words = (s) => (typeof s === 'string' ? s.split('|') : [JSON.stringify(s)]);
  return [...new Set([...words(a), ...words(b)])].sort().join('|');
}
