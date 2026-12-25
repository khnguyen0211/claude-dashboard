// The contract of a piece: data only, no code. engine/score-plan.js reads it, scripts/check-scores.mjs checks it.
export type InstrumentName = 'piano' | 'box' | 'kalimba' | 'harp' | 'zither' | 'flute' | 'pad'; // engine/instruments.js

interface Part {
  readonly by: InstrumentName;
  /** 0..1 */
  readonly loud: number;
  /** Octaves up or down from what is written. */
  readonly octave?: number;
  /** -1 left .. 1 right. */
  readonly pan?: number;
  /** The rounds it plays in (0 and 1 take turns); absent = both. */
  readonly round?: 0 | 1;
}
/** Notes one after the other: "D5:2 B4:1 -:1 | ..." (name:beats, "-" = rest, "|" = next bar). `from` = only notes at least so many beats long. */
export interface Melody extends Part {
  readonly line: string;
  readonly from?: number;
}
/** What the hand does with every chord: [beat, which note]; 0 = the bass, 1.. = the notes above it. */
export interface Pattern extends Part {
  readonly steps: readonly (readonly [beat: number, note: number])[];
}
/** The whole chord, held. */
export interface Held extends Part {
  readonly held: true;
}
export interface Score {
  readonly bpm: number;
  /** Beats a bar. */
  readonly beats: number;
  /** One chord a bar, "bass note note note | ...". An even number of bars. */
  readonly chords: string;
  readonly parts: readonly (Melody | Pattern | Held)[];
  /** Evens out the pieces against each other (measure() on the demo page). 1 = as written. */
  readonly level?: number;
}
