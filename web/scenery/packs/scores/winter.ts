// Winter (plan 15): a music box in the snow, in D, three beats a bar. Written for this app.
import type { Score } from '../../scenery.ts';

const LINE = `F#4:2 A4:1 | D5:3 | B4:2 G4:1 | A4:3 |
  F#4:2 A4:1 | F#5:2 D5:1 | E5:3 | C#5:3 |
  D5:2 B4:1 | A4:3 | G4:2 B4:1 | F#4:3 |
  G4:1 B4:1 D5:1 | E5:2 C#5:1 | D5:3 | -:3`;

export const winterMusic: Score = {
  bpm: 58,
  beats: 3,
  level: 1.12,
  chords: `D3 A3 D4 F#4 | B2 B3 D4 F#4 | G2 B3 D4 G4 | A2 A3 C#4 E4 |
    D3 A3 D4 F#4 | B2 B3 D4 F#4 | E3 G3 B3 E4 | A2 A3 C#4 E4 |
    G2 B3 D4 G4 | F#2 A3 D4 F#4 | E3 G3 B3 E4 | B2 B3 D4 F#4 |
    G2 B3 D4 G4 | A2 A3 C#4 E4 | D3 A3 D4 F#4 | D3 A3 D4 F#4`,
  parts: [
    { by: 'pad', held: true, loud: 0.8 },
    {
      by: 'harp',
      steps: [
        [0, 0],
        [1, 1],
        [2, 2],
      ],
      loud: 0.3,
      pan: -0.2,
    },
    { by: 'box', line: LINE, octave: 1, loud: 0.5, pan: 0.15, round: 0 },
    { by: 'piano', line: LINE, from: 2, loud: 0.4, round: 1 },
  ],
};
