// Reads a score (web/scenery/scenery.ts) into notes with their time in seconds (plan 15). Pure: test/unit/web/scenery-music.test.ts.
import type { InstrumentName, Melody, Pattern, Score } from '../scenery.ts';

export interface Note {
  readonly by: InstrumentName;
  /** Seconds from the start of its bar. */
  readonly at: number;
  readonly seconds: number;
  /** One, or a whole chord for what holds it. */
  readonly midi: readonly number[];
  readonly loud: number;
  readonly pan: number;
}

/** How many times the piece goes round before it repeats exactly: once with its melody, once with less of it. */
export const ROUNDS = 2;

const LETTERS: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "F#4" -> 66 */
export function midiOf(name: string): number {
  const [letter = '', sign] = [name[0], name.length > 2 ? name[1] : ''];
  return 12 * (Number(name.at(-1)) + 1) + (LETTERS[letter] ?? NaN) + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
}
export const hertz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

const words = (text: string): string[] => text.trim().split(/ +/);

export const chordsOf = (score: Score): number[][] => score.chords.split('|').map((bar) => words(bar).map(midiOf));

export interface Written {
  readonly midi: number | null;
  readonly at: number;
  readonly beats: number;
}
/** The bars of a melody, each its notes in beats. */
export const barsOf = (line: string): Written[][] =>
  line.split('|').map((bar) => {
    let at = 0;
    return words(bar).map((word) => {
      const [name = '-', beats = '1'] = word.split(':');
      const note = { midi: name === '-' ? null : midiOf(name), at, beats: Number(beats) };
      at += note.beats;
      return note;
    });
  });

export const barSeconds = ({ beats, bpm }: Score): number => (beats * 60) / bpm;
export const barCount = (score: Score): number => chordsOf(score).length;

const written = (part: Melody, bar: number): Written[] =>
  (barsOf(part.line)[bar] ?? []).filter((n) => n.midi !== null && n.beats >= (part.from ?? 0));
const stepped = (part: Pattern, chord: readonly number[], beats: number): Written[] =>
  part.steps.map(([at, which]) => ({ midi: chord[which] ?? null, at, beats: beats - at }));

/** Everything that begins in one bar; `bar` counts on through the rounds. */
export function notesOf(score: Score, bar: number): Note[] {
  const chords = chordsOf(score);
  const [here, round] = [bar % chords.length, Math.floor(bar / chords.length) % ROUNDS];
  const chord = chords[here] ?? [];
  const beat = 60 / score.bpm;
  return score.parts
    .filter((part) => part.round === undefined || part.round === round)
    .flatMap((part) => {
      const { by, pan = 0, octave = 0 } = part;
      const loud = part.loud * (score.level ?? 1);
      const up = (midi: number): number => midi + 12 * octave;
      if ('held' in part) return [{ by, at: 0, seconds: barSeconds(score), midi: chord.map(up), loud, pan }];
      const notes = 'line' in part ? written(part, here) : stepped(part, chord, score.beats);
      return notes.flatMap((n) =>
        n.midi === null ? [] : [{ by, at: n.at * beat, seconds: n.beats * beat, midi: [up(n.midi)], loud, pan }],
      );
    });
}
