---
name: browser-made-music
description: Makes background music without any sound file, download, sample library, AI service or licence - the piece is written as a few lines of text (chords and a melody) and the browser itself builds the instruments (piano, music box, kalimba, harp, đàn tranh, bamboo flute, strings) with the Web Audio API, records it once and plays it almost for free. Use whenever the user wants background, ambient, lo-fi, focus or theme music, a sound mood per theme or screen, "nhạc nền", "tự tạo nhạc", generated or procedural audio, soft UI sounds, royalty-free music for a site or a game, or asks how the theme music was made. Ships an engine, sample pieces and a checker that finds wrong notes without listening.
---

# Music written as text, played by the browser

Three separate things, so each can change alone:

1. **The score** is data: tempo, one chord a bar, a melody, who plays what. A piece is about 20 lines.
2. **The instruments** are arithmetic: a tone, how loud it is over time, how its colour changes. No recordings.
3. **The player** turns two bars at a time into a recording in the background, once, then only plays recordings.

Why not download music: licences, megabytes, a loop that is heard within a minute, and nothing that fits *this* theme. Why not play the notes live:
dozens of oscillators and a reverb would run all day while someone works.

## Start from the starter

`assets/starter/` runs as it is (`python -m http.server` in that folder). `engine/` is the engine, `scores/` three pieces, `score.d.ts` the
contract, `index.html` a listening page (`await measureAll()` in its console prints loudness, peaks and preparation time).

```js
const player = new MusicPlayer();
button.onclick = () => (player.playing ? player.stop() : player.play(SCORES.winter)); // sound needs a click first
```

## Write a piece

```js
export const winterMusic = {
  bpm: 58, beats: 3,
  chords: `D3 A3 D4 F#4 | B2 B3 D4 F#4 | ...`,          // one a bar: bass first, then the notes above
  parts: [
    { by: 'pad', held: true, loud: 0.8 },                // the chord, far away
    { by: 'harp', steps: [[0, 0], [1, 1], [2, 2]], loud: 0.3, pan: -0.2 },   // [beat, which note of the chord]
    { by: 'box', line: `F#4:2 A4:1 | D5:3 | ...`, octave: 1, loud: 0.5, round: 0 },   // name:beats, "-" is a rest
    { by: 'piano', line: LINE, from: 2, loud: 0.4, round: 1 },   // second round: only the long notes, another instrument
  ],
};
```

1. **Mood in one line**: who is listening, what are they doing? Music to work by is not music to listen to.
2. **Choose the instruments and the scale** from the mood (`references/composing.md` has a table).
3. **Eight or sixteen bars of chords** that share notes from one to the next.
4. **The melody last**: long notes land on notes of the chord, a breath every two or four bars, the last bar a long note or a rest.
5. **A second round that is thinner** or played by another instrument: it then takes 80-140 seconds to repeat.
6. `node scripts/check-scores.mjs path/to/scores/index.js`, then `measureAll()`, then **ask a person to listen**.

## Check what you cannot hear

An agent has no ears, so rules replace them. The checker finds: bars with too many or too few beats, long notes a half tone away from a note of
the chord (the ugliest mistake there is), more than 2.2 notes a second, notes too high or too low, a hard end, repeating too soon.
`measureAll()` finds: clipping, pieces that are louder than others (even them out with `level`, about -31 dB each), slow preparation.

Say plainly in the report that nobody has listened yet. First make two or three samples of different moods and let the owner judge the *sound*;
write the rest after that. Expect the answer "nice, but calmer": for background music go slower, softer and thinner than feels natural.

## Behave well

- **Silent until asked, at every opening.** Browsers refuse sound before a click, people resent it after one.
- One small speaker button with its state (`aria-pressed`), not a player with a timeline.
- Fade in 1.5 s, out 2.5 s; another theme's piece comes in while the old one goes out.
- One tab at a time (BroadcastChannel). Off means the AudioContext is suspended: no processor time.
- Schedule on the audio clock a few seconds ahead, never with timers alone; a busy page then never makes gaps.
- **Loading another document stops the sound**, for one to two seconds until the next page plays again. Within a single-page app nothing is
  heard. Making it seamless across documents means handing over prepared audio; usually not worth it.

`references/sound-design.md`: how each instrument is built, reverb, why recordings are two bars, faults. Read it to add an instrument or
when something sounds cheap. `references/composing.md`: moods, scales, chords, melody rules, worked example. Read it before writing a piece.
