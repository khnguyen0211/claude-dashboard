// Christmas (plan 15): "Silent Night" (F. X. Gruber, 1818, public domain), very softly on a music box and a piano.
import type { Score } from '../../scenery.ts';

const LINE = `G4:1.5 A4:.5 G4:1 | E4:3 | G4:1.5 A4:.5 G4:1 | E4:3 |
  D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 |
  A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 |
  A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 |
  D5:2 D5:1 | F5:1.5 D5:.5 B4:1 | C5:3 | E5:3 |
  C5:1 G4:1 E4:1 | G4:1.5 F4:.5 D4:1 | C4:3 | -:3`;

export const christmasMusic: Score = {
  bpm: 63,
  beats: 3,
  level: 0.86,
  chords: `C3 G3 C4 E4 | C3 G3 C4 E4 | C3 G3 C4 E4 | C3 G3 C4 E4 |
    G2 G3 B3 D4 | G2 G3 B3 D4 | C3 G3 C4 E4 | C3 G3 C4 E4 |
    F2 A3 C4 F4 | F2 A3 C4 F4 | C3 G3 C4 E4 | C3 G3 C4 E4 |
    F2 A3 C4 F4 | F2 A3 C4 F4 | C3 G3 C4 E4 | C3 G3 C4 E4 |
    G2 G3 B3 D4 | G2 G3 B3 D4 | C3 G3 C4 E4 | C3 G3 C4 E4 |
    C3 G3 C4 E4 | G2 G3 B3 D4 | C3 G3 C4 E4 | C3 G3 C4 E4`,
  parts: [
    { by: 'pad', held: true, loud: 0.75 },
    {
      by: 'harp',
      steps: [
        [0, 0],
        [1, 1],
        [1.5, 2],
        [2, 3],
      ],
      loud: 0.26,
      pan: -0.25,
    },
    { by: 'box', line: LINE, octave: 1, loud: 0.5, pan: 0.15, round: 0 },
    { by: 'piano', line: LINE, loud: 0.5, round: 1 },
  ],
};
