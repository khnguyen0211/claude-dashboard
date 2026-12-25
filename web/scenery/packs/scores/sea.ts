// Without a scenery (plan 15): the sea, far strings and now and then one note of a piano, in D. Written for this app.
import type { Score } from '../../scenery.ts';

const LINE = `F#4:4 | A4:4 | G4:4 | D5:4 |
  F#4:4 | B4:4 | A4:4 | -:4`;

export const seaMusic: Score = {
  bpm: 48,
  beats: 4,
  level: 0.91,
  chords: `D3 A3 D4 F#4 | D3 A3 D4 F#4 | G2 B3 D4 G4 | G2 B3 D4 G4 |
    B2 B3 D4 F#4 | B2 B3 D4 F#4 | A2 A3 C#4 E4 | A2 A3 D4 E4`,
  parts: [
    { by: 'pad', held: true, loud: 0.95 },
    { by: 'piano', steps: [[0, 0]], loud: 0.34 },
    { by: 'piano', line: LINE, loud: 0.4 },
  ],
};
