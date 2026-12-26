// Plays the music of the scenery on screen (plan 15): off until the owner asks; another scenery's piece comes in while the old one goes
// out; behind it the sea. One tab plays at a time. Whether it is on is kept for this browser tab only: opening the app is always
// silent, going from page to page goes on where it was.
import { currentScenery, SCENERY_ATTRIBUTE } from '../current.ts';
import { PLAIN_MUSIC } from '../registry.ts';
import type { Score } from '../scenery.ts';
import { noise } from './room.ts';
import { Segments } from './segments.ts';

const IN_SECONDS = 1.5;
const OUT_SECONDS = 2.5;
const AHEAD_SECONDS = 4;
const LOOK_MS = 700;
const KEY = 'scenery.music.v1';
const CHANNEL = 'cad-music';

/** One piece that plays, or fades out. */
class Piece {
  readonly score: Score;
  readonly #ctx: AudioContext;
  readonly #segments: Segments;
  readonly #gain: GainNode;
  #timer: ReturnType<typeof setInterval> | undefined;
  /** The next recording and when it starts. */
  #index: number;
  #next = 0;
  #busy = false;

  constructor(ctx: AudioContext, score: Score, from: number) {
    this.score = score;
    this.#ctx = ctx;
    this.#segments = new Segments(score);
    this.#index = from;
    this.#gain = new GainNode(ctx, { gain: 0 });
    this.#gain.gain.linearRampToValueAtTime(1, ctx.currentTime + IN_SECONDS);
    this.#gain.connect(ctx.destination);
    this.#timer = setInterval(() => void this.#fill(), LOOK_MS);
    void this.#fill();
  }

  /** Where it is, to go on from there on the next page. */
  get place(): number {
    return Math.max(0, this.#index - 1);
  }

  async #fill(): Promise<void> {
    if (this.#busy || this.#next - this.#ctx.currentTime > AHEAD_SECONDS) return;
    this.#busy = true;
    const buffer = await this.#segments.at(this.#index);
    this.#busy = false;
    if (!this.#timer) return;
    const start = Math.max(this.#next, this.#ctx.currentTime + 0.05);
    const source = new AudioBufferSourceNode(this.#ctx, { buffer });
    source.connect(this.#gain);
    source.start(start);
    this.#next = start + this.#segments.seconds;
    this.#index++;
    void this.#segments.at(this.#index); // ready before it is needed
  }

  leave(): void {
    clearInterval(this.#timer);
    this.#timer = undefined;
    this.#gain.gain.cancelScheduledValues(this.#ctx.currentTime);
    this.#gain.gain.setTargetAtTime(0, this.#ctx.currentTime, OUT_SECONDS / 4);
    setTimeout(() => this.#gain.disconnect(), OUT_SECONDS * 1500);
  }
}

export class MusicPlayer {
  #ctx: AudioContext | null = null;
  #piece: Piece | null = null;
  #sea: GainNode | null = null;
  #on = false;
  readonly #changed: () => void;
  readonly #tabs = new BroadcastChannel(CHANNEL);
  readonly #watch = new MutationObserver(() => this.#follow());

  constructor(changed: () => void) {
    this.#changed = changed;
    this.#tabs.addEventListener('message', () => this.#on && this.turn(false)); // another tab began to play
    window.addEventListener('pagehide', () => this.#keep());
    setInterval(() => this.#follow(), 30_000); // "auto" at midnight
  }

  get on(): boolean {
    return this.#on;
  }

  /** The music was on when this tab left the page before: go on, or as soon as the browser lets it (it wants a click first). */
  resume(): void {
    const kept = this.#kept();
    if (Number.isNaN(kept)) return;
    this.turn(true, kept);
    const wake = (): void => void this.#ctx?.resume();
    window.addEventListener('pointerdown', wake, { once: true, capture: true });
    window.addEventListener('keydown', wake, { once: true, capture: true });
  }

  turn(on: boolean, from = 0): void {
    this.#on = on;
    if (on) {
      this.#ctx ??= new AudioContext({ latencyHint: 'playback' });
      void this.#ctx.resume();
      this.#tabs.postMessage('playing');
      this.#watch.observe(document.documentElement, { attributeFilter: [SCENERY_ATTRIBUTE] });
      this.#shore(this.#ctx);
      this.#follow(from);
    } else {
      this.#watch.disconnect();
      this.#piece?.leave();
      this.#piece = null;
      if (this.#ctx) this.#sea?.gain.setTargetAtTime(0, this.#ctx.currentTime, OUT_SECONDS / 4);
      const quiet = this.#ctx;
      setTimeout(() => !this.#on && void quiet?.suspend(), OUT_SECONDS * 1500); // silent: nothing to work out
    }
    this.#keep();
    this.#changed();
  }

  #follow(from = 0): void {
    if (!this.#on || !this.#ctx) return;
    const score = currentScenery()?.music ?? PLAIN_MUSIC;
    if (this.#piece?.score === score) return;
    this.#piece?.leave();
    this.#piece = new Piece(this.#ctx, score, from);
  }

  /** Where the piece was; not a number = the music was off, or nobody can say. */
  #kept(): number {
    try {
      return Number(sessionStorage.getItem(KEY) ?? NaN);
    } catch {
      return NaN; // blocked storage: silent
    }
  }

  #keep(): void {
    try {
      if (this.#on) sessionStorage.setItem(KEY, String(this.#piece?.place ?? 0));
      else sessionStorage.removeItem(KEY);
    } catch {
      // blocked storage: the next page is silent
    }
  }

  /** Waves on the island's shore, hardly heard. */
  #shore(ctx: AudioContext): void {
    if (!this.#sea) {
      this.#sea = new GainNode(ctx, { gain: 0 });
      const [water, swell] = [
        new AudioBufferSourceNode(ctx, { buffer: noise(9, 2), loop: true }),
        new OscillatorNode(ctx, { frequency: 0.08 }),
      ];
      const waves = new GainNode(ctx, { gain: 0.6 });
      swell.connect(new GainNode(ctx, { gain: 0.38 })).connect(waves.gain);
      water
        .connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 480 }))
        .connect(waves)
        .connect(this.#sea)
        .connect(ctx.destination);
      water.start();
      swell.start();
    }
    this.#sea.gain.cancelScheduledValues(ctx.currentTime);
    this.#sea.gain.setTargetAtTime(0.014, ctx.currentTime, 0.8);
  }
}
