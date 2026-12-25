// Mid-Autumn (plan 15): a lullaby under the full moon, flute and dan tranh on five tones, in C. Written for this app.
import type { Score } from '../../scenery.ts';

const LINE = `E5:2 G5:1 E5:1 | D5:1 C5:1 A4:2 | G4:1 A4:1 C5:2 | D5:3 -:1 |
  E5:1.5 D5:.5 C5:1 A4:1 | G4:3 -:1 | D5:2 A4:2 | G4:3 -:1 |
  G5:2 E5:1 D5:1 | C5:2 E5:2 | A5:2 G5:1 E5:1 | C5:3 -:1 |
  E5:1 D5:1 C5:1 G4:1 | A4:1 G4:1 D5:2 | C5:4 | -:4`;

export const midAutumnMusic: Score = {
  bpm: 54,
  beats: 4,
  level: 1.32,
  chords: `C3 E4 G4 C5 | A2 E4 A4 C5 | C3 E4 G4 C5 | G2 D4 G4 D5 |
    A2 E4 A4 C5 | C3 E4 G4 C5 | D3 D4 G4 A4 | G2 D4 G4 D5 |
    C3 E4 G4 C5 | E3 E4 G4 C5 | A2 E4 A4 C5 | A2 E4 A4 C5 |
    C3 E4 G4 C5 | G2 D4 G4 D5 | C3 E4 G4 C5 | C3 E4 G4 C5`,
  parts: [
    { by: 'pad', held: true, octave: -1, loud: 0.65 },
    {
      by: 'zither',
      steps: [
        [0, 0],
        [1, 1],
        [2, 2],
        [3, 1],
      ],
      octave: -1,
      loud: 0.24,
      pan: -0.25,
    },
    { by: 'flute', line: LINE, loud: 0.5, pan: 0.2, round: 0 },
    { by: 'zither', line: LINE, from: 1, loud: 0.42, pan: 0.05, round: 1 },
  ],
};
