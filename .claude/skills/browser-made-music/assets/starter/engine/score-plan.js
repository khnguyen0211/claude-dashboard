// Reads a score (score.d.ts) into notes with their time in seconds. Pure: runs in Node too (scripts/check-scores.mjs).

/** How many times the piece goes round before it repeats exactly: once with its melody, once with less of it. */
export const ROUNDS = 2;

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "F#4" -> 66 */
export function midiOf(name) {
  const [letter = '', sign] = [name[0], name.length > 2 ? name[1] : ''];
  return 12 * (Number(name.at(-1)) + 1) + (LETTERS[letter] ?? NaN) + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
}
export const hertz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

const words = (text) => text.trim().split(/ +/);

export const chordsOf = (score) => score.chords.split('|').map((bar) => words(bar).map(midiOf));

/** The bars of a melody, each its notes in beats. */
export const barsOf = (line) =>
  line.split('|').map((bar) => {
    let at = 0;
    return words(bar).map((word) => {
      const [name = '-', beats = '1'] = word.split(':');
      const note = { midi: name === '-' ? null : midiOf(name), at, beats: Number(beats) };
      at += note.beats;
      return note;
    });
  });

export const barSeconds = ({ beats, bpm }) => (beats * 60) / bpm;
export const barCount = (score) => chordsOf(score).length;

const written = (part, bar) => (barsOf(part.line)[bar] ?? []).filter((n) => n.midi !== null && n.beats >= (part.from ?? 0));
const stepped = (part, chord, beats) => part.steps.map(([at, which]) => ({ midi: chord[which] ?? null, at, beats: beats - at }));

/** Everything that begins in one bar; `bar` counts on through the rounds. */
export function notesOf(score, bar) {
  const chords = chordsOf(score);
  const [here, round] = [bar % chords.length, Math.floor(bar / chords.length) % ROUNDS];
  const chord = chords[here] ?? [];
  const beat = 60 / score.bpm;
  return score.parts
    .filter((part) => part.round === undefined || part.round === round)
    .flatMap((part) => {
      const { by, pan = 0, octave = 0 } = part;
      const loud = part.loud * (score.level ?? 1);
      const up = (midi) => midi + 12 * octave;
      if ('held' in part) return [{ by, at: 0, seconds: barSeconds(score), midi: chord.map(up), loud, pan }];
      const notes = 'line' in part ? written(part, here) : stepped(part, chord, score.beats);
      return notes.flatMap((n) =>
        n.midi === null ? [] : [{ by, at: n.at * beat, seconds: n.beats * beat, midi: [up(n.midi)], loud, pan }],
      );
    });
}
