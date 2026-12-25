// Spring (plan 15): a bamboo flute over a harp, in G. Written for this app.
import type { Score } from '../../scenery.ts';

const LINE = `D5:2 B4:1 A4:1 | G4:3 -:1 | E5:2 D5:1 C5:1 | A4:3 -:1 |
  B4:1 D5:1 G5:2 | E5:3 -:1 | C5:1 E5:1 A4:2 | D5:3 -:1 |
  G5:2 E5:2 | D5:3 -:1 | C5:1.5 B4:.5 A4:2 | G4:3 -:1 |
  E5:2 G5:2 | F#5:1 E5:1 D5:2 | G4:4 | -:4`;

export const springMusic: Score = {
  bpm: 60,
  beats: 4,
  level: 1.08,
  chords: `G2 B3 D4 G4 | E3 B3 E4 G4 | C3 C4 E4 G4 | D3 A3 D4 F#4 |
    G2 B3 D4 G4 | E3 B3 E4 G4 | A2 C4 E4 A4 | D3 A3 D4 F#4 |
    C3 C4 E4 G4 | B2 B3 D4 G4 | A2 C4 E4 A4 | E3 B3 E4 G4 |
    C3 C4 E4 G4 | D3 A3 D4 F#4 | G2 B3 D4 G4 | G2 B3 D4 G4`,
  parts: [
    { by: 'pad', held: true, loud: 0.7 },
    {
      by: 'harp',
      steps: [
        [0, 0],
        [1, 1],
        [1.5, 2],
        [2, 3],
        [3, 2],
      ],
      loud: 0.36,
      pan: -0.25,
    },
    { by: 'flute', line: LINE, loud: 0.6, pan: 0.2, round: 0 },
    { by: 'harp', line: LINE, from: 2, loud: 0.42, pan: 0.2, round: 1 },
  ],
};
