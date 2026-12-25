// A piece as a row of short recordings (plan 15): a few bars each, worked out in the background once and then only played, so music costs
// next to nothing while the owner works. Each has room at its end for the notes that still ring; the next one begins over it.
import type { Score } from '../scenery.ts';
import { INSTRUMENTS } from './instruments.ts';
import { hall, RATE, TAIL_SECONDS } from './room.ts';
import { barCount, barSeconds, notesOf, ROUNDS } from './score-plan.ts';

const BARS = 2;
/** Nobody plays like a clock. */
const LATE_SECONDS = 0.014;

export class Segments {
  readonly #score: Score;
  readonly #made = new Map<number, Promise<AudioBuffer>>();
  /** From the start of one to the start of the next. */
  readonly seconds: number;
  readonly count: number;

  constructor(score: Score) {
    this.#score = score;
    this.seconds = BARS * barSeconds(score);
    this.count = (barCount(score) * ROUNDS) / BARS;
  }

  /** The recording at this place; the row goes round. */
  at(index: number): Promise<AudioBuffer> {
    const place = index % this.count;
    const made = this.#made.get(place) ?? this.#record(place);
    this.#made.set(place, made);
    return made;
  }

  #record(place: number): Promise<AudioBuffer> {
    const ctx = new OfflineAudioContext(2, Math.ceil((this.seconds + TAIL_SECONDS) * RATE), RATE);
    const out = new GainNode(ctx);
    out.connect(ctx.destination);
    out
      .connect(new ConvolverNode(ctx, { buffer: hall() }))
      .connect(new GainNode(ctx, { gain: 0.5 }))
      .connect(ctx.destination);
    for (let i = 0; i < BARS; i++)
      for (const note of notesOf(this.#score, place * BARS + i)) {
        const t = i * barSeconds(this.#score) + note.at + Math.random() * LATE_SECONDS;
        INSTRUMENTS[note.by](ctx, out, t, { ...note, loud: note.loud * (0.9 + Math.random() * 0.16) });
      }
    return ctx.startRendering();
  }
}
