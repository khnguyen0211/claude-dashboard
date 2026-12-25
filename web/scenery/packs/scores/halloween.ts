// Halloween (plan 15): a slow waltz of a music box in A minor, mysterious, never frightening. Written for this app.
import type { Score } from '../../scenery.ts';

const LINE = `E4:2 A4:1 | C5:2.5 B4:.5 | A4:2 F4:1 | D4:3 |
  E4:2 G#4:1 | B4:3 | C5:2 A4:1 | E4:3 |
  A4:2 C5:1 | F5:3 | E5:2 C5:1 | G4:3 |
  F4:1 A4:1 D5:1 | B4:2 G#4:1 | A4:3 | -:3`;

export const halloweenMusic: Score = {
  bpm: 66,
  beats: 3,
  level: 1.06,
  chords: `A2 A3 C4 E4 | A2 A3 C4 E4 | D3 A3 D4 F4 | D3 A3 D4 F4 |
    E3 G#3 B3 E4 | E3 G#3 B3 E4 | A2 A3 C4 E4 | A2 A3 C4 E4 |
    F2 A3 C4 F4 | F2 A3 C4 F4 | C3 G3 C4 E4 | C3 G3 C4 E4 |
    D3 A3 D4 F4 | E3 G#3 B3 E4 | A2 A3 C4 E4 | A2 A3 C4 E4`,
  parts: [
    { by: 'pad', held: true, loud: 0.7 },
    {
      by: 'harp',
      steps: [
        [0, 0],
        [1, 2],
        [2, 3],
      ],
      loud: 0.28,
      pan: -0.2,
    },
    { by: 'box', line: LINE, octave: 1, loud: 0.48, pan: 0.15, round: 0 },
    { by: 'piano', line: LINE, loud: 0.4, round: 1 },
  ],
};
