// Three sample scores. A chord is [bass, ...the hand above it]; a melody is "note:beats", bars parted by "|".
// Christmas: "Silent Night" (F. X. Gruber, 1818, public domain). Tet and Valentine: written for this app.
window.ThemeScores = (() => {
  const C = ['C3', 'E4', 'G4', 'C5'];
  const F = ['F3', 'F4', 'A4', 'C5'];
  const G = ['G2', 'D4', 'G4', 'B4'];

  const christmas = {
    id: 'christmas',
    name: 'Christmas',
    about: 'Silent Night (1818, public domain) on a music box, harp and strings',
    colours: ['#d3e6d6', '#1c6b3f'],
    bpm: 78,
    beats: 3,
    chords: [C, C, C, C, G, G, C, C, F, F, C, C, F, F, C, C, G, G, C, C, C, G, C, C],
    melodies: {
      tune: `G4:1.5 A4:.5 G4:1 | E4:3 | G4:1.5 A4:.5 G4:1 | E4:3 | D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 |
        A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 | A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 |
        D5:2 D5:1 | F5:1.5 D5:.5 B4:1 | C5:3 | E5:3 | C5:1 G4:1 E4:1 | G4:1.5 F4:.5 D4:1 | C4:3 | -:3`,
    },
    play({ band, bar, pass, chord, notes, t, beat, seconds, human }) {
      const [bass, ...hand] = chord;
      band.pad(t(0), [bass, ...hand.map((n) => n - 12)], seconds, 0.8);
      band.piano(t(0), bass, 3, 0.55 * human());
      // harp: up and down the chord in eighths
      [hand[0], hand[1], hand[2], hand[1], hand[0]].forEach((n, i) => band.zither(t(0.5 + i * 0.5), n - 12, 1, 0.2 * human(), -0.3));
      for (const n of notes('tune')) {
        if (pass % 2) band.piano(t(n.at), n.midi, n.beats, 0.95 * human());
        else band.box(t(n.at), n.midi + 12, n.beats, 0.95 * human());
        if (pass % 2 && n.beats >= 2) band.box(t(n.at + 1), n.midi + 24, 1, 0.3 * human());
      }
      if (bar === 23) [72, 76, 79, 84].forEach((n, i) => band.box(t(i * 0.5), n + 12, 1, 0.4)); // a small bell to go round again
    },
  };

  const tet = {
    id: 'tet',
    name: 'Lunar New Year',
    about: 'Dan tranh and bamboo flute on a five-tone scale, written for this app',
    colours: ['#fbe0ad', '#c0281c'],
    bpm: 69,
    beats: 4,
    chords: [
      ['D3', 'F#4', 'A4', 'D5'],
      ['G2', 'D4', 'G4', 'B4'],
      ['B2', 'D4', 'F#4', 'B4'],
      ['A2', 'E4', 'A4', 'D5'],
      ['D3', 'F#4', 'A4', 'D5'],
      ['B2', 'D4', 'F#4', 'B4'],
      ['E3', 'E4', 'G4', 'B4'],
      ['D3', 'D4', 'F#4', 'A4'],
      ['D3', 'F#4', 'A4', 'D5'],
      ['G2', 'D4', 'G4', 'B4'],
      ['B2', 'D4', 'F#4', 'B4'],
      ['A2', 'E4', 'A4', 'B4'],
      ['D3', 'F#4', 'A4', 'D5'],
      ['G2', 'D4', 'G4', 'B4'],
      ['A2', 'E4', 'A4', 'B4'],
      ['D3', 'D4', 'F#4', 'A4'],
    ],
    melodies: {
      zither: `D5:1 B4:.5 A4:.5 F#4:1 A4:1 | B4:1.5 D5:.5 A4:2 | F#4:1 A4:.5 B4:.5 D5:1 E5:1 | B4:1 D5:.5 B4:.5 A4:2 |
        D5:1 E5:.5 F#5:.5 E5:1 D5:1 | B4:1.5 A4:.5 F#4:2 | E4:1 F#4:.5 A4:.5 B4:1 A4:.5 F#4:.5 | E4:1 F#4:.5 E4:.5 D4:2 |
        -:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4`,
      flute: `-:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 | -:4 |
        A5:2 F#5:1 E5:1 | D5:1.5 E5:.5 B4:2 | D5:1 E5:1 F#5:1 A5:1 | E5:3 -:1 |
        F#5:1 E5:.5 D5:.5 B4:1 D5:1 | A4:1.5 B4:.5 D5:2 | E5:1 D5:.5 B4:.5 A4:1 F#4:.5 E4:.5 | D4:4`,
    },
    play({ band, bar, chord, notes, t, beat, seconds, human }) {
      const [bass, ...hand] = chord;
      band.pad(t(0), [bass, bass + 7, hand[0]], seconds, 0.75);
      band.zither(t(0), bass, 4, 0.5 * human(), 0);
      band.zither(t(2), bass + 12, 2, 0.26 * human(), 0);
      // the zither accompanies the flute, broken chords
      if (bar >= 8) [0, 1, 2, 1, 2, 1].forEach((k, i) => band.zither(t(0.5 + i * 0.5), hand[k], 1, 0.24 * human(), -0.25));
      // the run down the strings that opens a phrase
      if (bar === 0 || bar === 8) [86, 83, 81, 78, 76, 74, 71, 69].forEach((n, i) => band.zither(t(-0.62 + i * 0.075) + 0.6, n, 1, 0.13 + i * 0.012, -0.3 + i * 0.07));
      for (const n of notes('zither')) band.zither(t(n.at), n.midi, n.beats, 0.8 * human(), -0.1, n.beats >= 1.5);
      for (const n of notes('flute')) band.flute(t(n.at), n.midi, n.beats, 0.85 * human(), 0.2, n.beats * beat * 0.94);
    },
  };

  const valentine = {
    id: 'valentine',
    name: 'Valentine',
    about: 'A slow piano ballad with far strings, written for this app',
    colours: ['#fbd0db', '#c21f56'],
    bpm: 66,
    beats: 4,
    chords: [
      ['F2', 'A3', 'C4', 'E4'],
      ['A2', 'G3', 'C4', 'E4'],
      ['Bb2', 'A3', 'D4', 'F4'],
      ['C3', 'G3', 'Bb3', 'E4'],
      ['D3', 'A3', 'C4', 'F4'],
      ['A2', 'G3', 'C4', 'E4'],
      ['G2', 'Bb3', 'D4', 'F4'],
      ['C3', 'G3', 'Bb3', 'E4'],
      ['F2', 'A3', 'C4', 'E4'],
      ['C#3', 'G3', 'A3', 'E4'],
      ['D3', 'A3', 'C4', 'F4'],
      ['Bb2', 'G3', 'Db4', 'F4'],
      ['C3', 'A3', 'C4', 'F4'],
      ['C3', 'G3', 'Bb3', 'E4'],
      ['F2', 'A3', 'C4', 'E4'],
      ['F2', 'A3', 'C4', 'G4'],
    ],
    melodies: {
      tune: `C5:1.5 A4:.5 C5:1 E5:1 | D5:1 C5:3 | D5:1.5 Bb4:.5 D5:1 F5:1 | E5:1 D5:1 C5:2 |
        F5:1.5 E5:.5 D5:1 A4:1 | C5:3 A4:1 | Bb4:1 D5:1 F5:1 A5:1 | G5:2 E5:2 |
        A5:1.5 G5:.5 E5:1 C5:1 | C#5:1 E5:1 G5:2 | F5:1.5 E5:.5 D5:2 | Db5:1 F5:1 Bb4:2 |
        C5:1 F5:1 A5:2 | G5:1 F5:.5 E5:.5 D5:1 E5:1 | F5:4 | -:4`,
    },
    play({ band, bar, pass, chord, notes, t, seconds, human }) {
      const [bass, a, b, c] = chord;
      band.pad(t(0), [bass, a, b, c], seconds, pass % 2 || bar >= 8 ? 1 : 0.6);
      band.piano(t(0), bass, 4, 0.6 * human());
      [a, b, c, b, a, b, c].forEach((n, i) => band.piano(t(0.5 + i * 0.5), n, 1, (i % 4 === 3 ? 0.36 : 0.27) * human()));
      for (const n of notes('tune')) {
        band.piano(t(n.at), n.midi, n.beats, human());
        if (pass % 2 && n.beats >= 1.5) band.box(t(n.at + 0.5), n.midi + 12, 1, 0.28 * human());
      }
    },
  };

  return [christmas, tet, valentine];
})();
