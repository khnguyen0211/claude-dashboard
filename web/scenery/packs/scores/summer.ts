// Summer (plan 15): a kalimba by the sea, in C. Written for this app.
import type { Score } from '../../scenery.ts';

const LINE = `G4:1 E5:1 D5:2 | C5:3 -:1 | E5:1 G5:1 E5:2 | D5:3 -:1 |
  G4:1 E5:1 D5:1 E5:1 | A4:1 C5:1 F5:2 | A4:1 D5:1 F5:2 | E5:1 D5:3 |
  C5:2 A4:2 | B4:2 D5:2 | G5:2 E5:1 D5:1 | C5:3 -:1 |
  A4:1 C5:1 G5:2 | E5:2 D5:2 | C5:4 | -:4`;

export const summerMusic: Score = {
  bpm: 62,
  beats: 4,
  level: 1.17,
  chords: `C3 G3 D4 E4 | F2 A3 C4 G4 | A2 G3 C4 E4 | G2 B3 D4 E4 |
    C3 G3 D4 E4 | F2 A3 C4 G4 | D3 A3 C4 F4 | G2 B3 D4 E4 |
    F2 A3 C4 G4 | G2 B3 D4 E4 | E3 G3 B3 D4 | A2 G3 C4 E4 |
    F2 A3 C4 G4 | G2 B3 D4 E4 | C3 G3 D4 E4 | C3 G3 D4 E4`,
  parts: [
    { by: 'pad', held: true, loud: 0.75 },
    {
      by: 'harp',
      steps: [
        [0, 0],
        [1.5, 1],
        [2, 2],
        [3, 3],
      ],
      loud: 0.32,
      pan: -0.25,
    },
    { by: 'kalimba', line: LINE, loud: 0.6, pan: 0.15, round: 0 },
    { by: 'kalimba', line: LINE, from: 2, loud: 0.42, pan: 0.15, round: 1 },
  ],
};
