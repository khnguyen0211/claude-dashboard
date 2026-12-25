// Checks every piece as written, without listening: node check-scores.mjs [path/to/scores/index.js]
// Whole bars, notes that belong to their chord, slow and sparse enough to work by, a calm end, long before it repeats.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const index = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../assets/starter/scores/index.js'));
const { SCORES } = await import(pathToFileURL(index).href);
const plan = await import(pathToFileURL(path.join(path.dirname(index), '../engine/score-plan.js')).href);
const { barSeconds, barsOf, chordsOf, notesOf, ROUNDS } = plan;

/** For background music. Another purpose, other limits: change them here, on purpose. */
const LIMITS = { bpm: 66, notesPerSecond: 2.2, secondsBeforeRepeat: 75, lowest: 28, highest: 93 };

function problemsOf(score) {
  const found = [];
  const chords = chordsOf(score);
  const seconds = chords.length * barSeconds(score) * ROUNDS;
  if (chords.length % 2) found.push(`${chords.length} bars: recordings are two bars long, use an even number`);
  if (!chords.flat().every(Number.isFinite)) found.push('a name in the chords is not a note');
  if (score.bpm > LIMITS.bpm) found.push(`${score.bpm} beats a minute is too fast`);
  if (seconds < LIMITS.secondsBeforeRepeat) found.push(`repeats after ${Math.round(seconds)} s`);
  for (const { line } of score.parts.filter((p) => 'line' in p)) {
    const bars = barsOf(line);
    if (bars.length !== chords.length) found.push(`${bars.length} bars of melody, ${chords.length} chords`);
    if (!bars.at(-1).some((n) => n.beats >= score.beats)) found.push('the last bar is not one long note or a rest');
    bars.forEach((bar, i) => {
      const beats = bar.reduce((sum, n) => sum + n.beats, 0);
      if (beats !== score.beats) found.push(`bar ${i + 1}: ${beats} beats instead of ${score.beats}`);
      const tones = new Set((chords[i] ?? []).map((m) => m % 12));
      for (const { midi, beats: long } of bar) {
        if (midi === null || long < 1 || tones.has(midi % 12)) continue;
        if ([...tones].some((t) => [1, 11].includes((midi - t + 12) % 12))) found.push(`bar ${i + 1}: note ${midi} rubs against its chord`);
      }
    });
  }
  const notes = Array.from({ length: chords.length * ROUNDS }, (_, bar) => notesOf(score, bar)).flat();
  const pace = notes.filter((n) => n.by !== 'pad').length / seconds;
  if (pace > LIMITS.notesPerSecond) found.push(`${pace.toFixed(1)} notes a second`);
  for (const m of new Set(notes.flatMap((n) => n.midi))) if (!(m >= LIMITS.lowest && m <= LIMITS.highest)) found.push(`note ${m} is too low or too high`);
  return [...new Set(found)];
}

let bad = 0;
for (const [name, score] of Object.entries(SCORES)) {
  const problems = problemsOf(score);
  bad += problems.length;
  console.log(problems.length ? `✖ ${name}\n  - ${problems.join('\n  - ')}` : `✔ ${name}`);
}
process.exitCode = bad ? 1 : 0;
