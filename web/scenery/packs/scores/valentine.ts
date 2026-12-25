// Valentine (plan 15): a slow piano with far strings, in F. Written for this app.
import type { Score } from '../../scenery.ts';

const LINE = `C5:2 A4:1 C5:1 | D5:1 C5:3 | D5:2 F5:2 | E5:1 D5:1 C5:2 |
  F5:1.5 E5:.5 D5:1 A4:1 | C5:3 -:1 | Bb4:1 D5:1 F5:2 | G5:2 E5:2 |
  A5:1.5 G5:.5 E5:1 C5:1 | C#5:1 E5:1 G5:2 | F5:1.5 E5:.5 D5:2 | Db5:1 F5:1 Bb4:2 |
  C5:1 F5:1 A5:2 | G5:1 F5:.5 E5:.5 D5:1 E5:1 | F5:4 | -:4`;

export const valentineMusic: Score = {
  bpm: 54,
  beats: 4,
  level: 0.69,
  chords: `F2 A3 C4 E4 | A2 G3 C4 E4 | Bb2 A3 D4 F4 | C3 G3 Bb3 E4 |
    D3 A3 C4 F4 | A2 G3 C4 E4 | G2 Bb3 D4 F4 | C3 G3 Bb3 E4 |
    F2 A3 C4 E4 | C#3 G3 A3 E4 | D3 A3 C4 F4 | Bb2 G3 Db4 F4 |
    C3 A3 C4 F4 | C3 G3 Bb3 E4 | F2 A3 C4 E4 | F2 A3 C4 G4`,
  parts: [
    { by: 'pad', held: true, loud: 0.75 },
    {
      by: 'piano',
      steps: [
        [0, 0],
        [1, 1],
        [2, 2],
        [3, 3],
      ],
      loud: 0.28,
    },
    { by: 'piano', line: LINE, loud: 0.56, round: 0 },
    { by: 'box', line: LINE, from: 2, loud: 0.4, pan: 0.15, round: 1 },
  ],
};
