// Plan 15 rows 1-4: the music of every scenery, checked as written: whole bars, notes that belong to their chord, slow and sparse enough to
// work by. Over the registry: the piece of a new pack is checked without a line here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barSeconds, barsOf, chordsOf, hertz, midiOf, notesOf, ROUNDS } from '../../../web/scenery/music/score-plan.ts';
import { FESTIVALS, PLAIN_MUSIC, SEASONS } from '../../../web/scenery/registry.ts';
import type { Melody, Score } from '../../../web/scenery/scenery.ts';

const PIECES: ReadonlyArray<readonly [string, Score]> = [
  ...[...SEASONS, ...FESTIVALS].map((s) => [s.id, s.music] as const),
  ['none', PLAIN_MUSIC],
];
const melodies = (score: Score): Melody[] => score.parts.filter((p): p is Melody => 'line' in p);
const roundSeconds = (score: Score): number => chordsOf(score).length * barSeconds(score);

test('names of notes', () => {
  assert.deepEqual(['A4', 'C4', 'F#4', 'Bb2', 'C#3'].map(midiOf), [69, 60, 66, 46, 49]);
  assert.equal(hertz(69), 440);
});

test('every piece is its own, and every bar is whole', () => {
  assert.equal(new Set(PIECES.map(([, s]) => s)).size, PIECES.length);
  for (const [id, score] of PIECES) {
    const chords = chordsOf(score);
    assert.ok(chords.flat().every(Number.isFinite), `${id}: every name of the chords is a note`);
    for (const { line } of melodies(score)) {
      const bars = barsOf(line);
      assert.equal(bars.length, chords.length, `${id}: a chord for every bar`);
      bars.forEach((bar, i) =>
        assert.equal(
          bar.reduce((sum, n) => sum + n.beats, 0),
          score.beats,
          `${id}: bar ${i + 1}`,
        ),
      );
    }
  }
});

test('no wrong notes: a held note of the melody is in its chord or at least a whole tone away from all of it', () => {
  for (const [id, score] of PIECES) {
    const chords = chordsOf(score);
    for (const { line } of melodies(score))
      barsOf(line).forEach((bar, i) => {
        const tones = new Set((chords[i] ?? []).map((m) => m % 12));
        for (const { midi, beats } of bar) {
          if (midi === null || beats < 1 || tones.has(midi % 12)) continue;
          const clash = [...tones].some((t) => [1, 11].includes((midi - t + 12) % 12));
          assert.ok(!clash, `${id}: bar ${i + 1}, note ${midi} rubs against its chord`);
        }
      });
  }
});

test('music to work by: slow, few notes at a time, never high and sharp, with rests, long before it repeats', () => {
  for (const [id, score] of PIECES) {
    assert.ok(score.bpm <= 66, `${id}: ${score.bpm} beats a minute`);
    assert.ok(roundSeconds(score) * ROUNDS >= 75, `${id}: ${Math.round(roundSeconds(score) * ROUNDS)} s before it repeats`);
    let struck = 0;
    for (let bar = 0; bar < chordsOf(score).length * ROUNDS; bar++)
      for (const note of notesOf(score, bar)) {
        if (note.by !== 'pad') struck++;
        assert.ok(note.loud > 0 && note.loud <= 1, id);
        for (const m of note.midi) assert.ok(m >= 28 && m <= 93, `${id}: ${m}`);
      }
    const each = struck / (roundSeconds(score) * ROUNDS);
    assert.ok(each <= 2.2, `${id}: ${each.toFixed(1)} notes a second`);
    assert.ok(
      melodies(score).every(({ line }) =>
        barsOf(line)
          .at(-1)
          ?.some((n) => n.beats >= score.beats),
      ),
      `${id}: ends calmly`,
    );
  }
});

test('two rounds differ: the second one is thinner or played by another', () => {
  for (const [id, score] of PIECES) {
    if (score === PLAIN_MUSIC) continue;
    const n = chordsOf(score).length;
    assert.notDeepEqual(notesOf(score, 0), notesOf(score, n), id);
  }
});
