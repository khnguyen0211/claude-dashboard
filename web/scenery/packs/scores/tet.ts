// Tet (plan 15): dan tranh and bamboo flute on five tones, in D. Written for this app.
import type { Score } from '../../scenery.ts';

const LINE = `D5:1 B4:.5 A4:.5 F#4:1 A4:1 | B4:1.5 D5:.5 A4:2 | F#4:1 A4:1 D5:2 | B4:1 D5:1 A4:2 |
  D5:1 E5:.5 F#5:.5 E5:1 D5:1 | B4:1.5 A4:.5 F#4:2 | E4:1 A4:1 B4:2 | A4:1 F#4:.5 E4:.5 D4:2 |
  A5:2 F#5:1 E5:1 | D5:1.5 E5:.5 B4:2 | D5:1 E5:1 F#5:2 | E5:3 -:1 |
  F#5:1 E5:.5 D5:.5 B4:1 D5:1 | A4:1.5 B4:.5 D5:2 | E5:1 D5:.5 B4:.5 A4:2 | D4:4`;

export const tetMusic: Score = {
  bpm: 58,
  beats: 4,
  level: 1.38,
  chords: `D3 F#4 A4 D5 | G2 D4 G4 B4 | B2 D4 F#4 B4 | A2 E4 A4 D5 |
    D3 F#4 A4 D5 | B2 D4 F#4 B4 | E3 E4 G4 B4 | D3 D4 F#4 A4 |
    D3 F#4 A4 D5 | G2 D4 G4 B4 | B2 D4 F#4 B4 | A2 E4 A4 B4 |
    D3 F#4 A4 D5 | G2 D4 G4 B4 | A2 E4 A4 B4 | D3 D4 F#4 A4`,
  parts: [
    { by: 'pad', held: true, octave: -1, loud: 0.6 },
    {
      by: 'zither',
      steps: [
        [0, 0],
        [1, 1],
        [2, 2],
        [3, 3],
      ],
      octave: -1,
      loud: 0.24,
      pan: -0.25,
    },
    { by: 'zither', line: LINE, loud: 0.5, pan: 0.05, round: 0 },
    { by: 'flute', line: LINE, from: 1, loud: 0.46, pan: 0.2, round: 1 },
  ],
};
