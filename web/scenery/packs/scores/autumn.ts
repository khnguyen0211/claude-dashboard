// Autumn (plan 15): a felt piano, a little wistful, in A minor. Written for this app.
import type { Score } from '../../scenery.ts';

const LINE = `E5:3 D5:1 | C5:2 A4:2 | G4:3 -:1 | B4:2 D5:2 |
  F5:2.5 E5:.5 D5:1 | C5:3 -:1 | A4:2 C5:2 | B4:3 -:1 |
  E5:2 G5:2 | A5:2 E5:2 | G5:2 E5:1 D5:1 | D5:3 -:1 |
  F5:1 D5:1 A4:2 | G4:2 B4:2 | A4:4 | -:4`;

export const autumnMusic: Score = {
  bpm: 54,
  beats: 4,
  level: 0.64,
  chords: `A2 G3 C4 E4 | F2 A3 C4 E4 | C3 G3 C4 E4 | G2 G3 B3 D4 |
    D3 A3 C4 F4 | A2 A3 C4 E4 | F2 A3 C4 E4 | E3 G3 B3 E4 |
    A2 G3 C4 E4 | F2 A3 C4 E4 | C3 G3 C4 E4 | G2 G3 B3 D4 |
    D3 A3 C4 F4 | E3 G3 B3 E4 | A2 A3 C4 E4 | A2 A3 C4 E4`,
  parts: [
    { by: 'pad', held: true, loud: 0.6 },
    {
      by: 'piano',
      steps: [
        [0, 0],
        [1, 1],
        [2, 2],
        [3, 3],
      ],
      loud: 0.3,
    },
    { by: 'piano', line: LINE, loud: 0.62, round: 0 },
    { by: 'piano', line: LINE, from: 2, octave: -1, loud: 0.5, round: 1 },
  ],
};
