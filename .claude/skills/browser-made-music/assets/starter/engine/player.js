// Plays one piece at a time: off until play() is called from a click, another piece fades in while the old one goes out, and nothing
// is worked out while it is silent. Recordings are scheduled a few seconds ahead on the audio clock, so a busy page never breaks them.
import { Segments } from './segments.js';

const IN_SECONDS = 1.5;
const OUT_SECONDS = 2.5;
const AHEAD_SECONDS = 4;
const LOOK_MS = 700;

class Piece {
  #ctx;
  #segments;
  #gain;
  #timer;
  #index = 0;
  #next = 0;
  #busy = false;

  constructor(ctx, out, score) {
    this.score = score;
    this.#ctx = ctx;
    this.#segments = new Segments(score);
    this.#gain = new GainNode(ctx, { gain: 0 });
    this.#gain.connect(out);
    this.#timer = setInterval(() => void this.#fill(), LOOK_MS);
    void this.#fill();
  }

  async #fill() {
    if (this.#busy || this.#next - this.#ctx.currentTime > AHEAD_SECONDS) return;
    this.#busy = true;
    const buffer = await this.#segments.at(this.#index);
    this.#busy = false;
    if (!this.#timer) return; // left meanwhile
    const start = Math.max(this.#next, this.#ctx.currentTime + 0.05);
    if (!this.#next) {
      this.#gain.gain.setValueAtTime(0, start);
      this.#gain.gain.linearRampToValueAtTime(1, start + IN_SECONDS);
    }
    const source = new AudioBufferSourceNode(this.#ctx, { buffer });
    source.connect(this.#gain);
    source.start(start);
    this.#next = start + this.#segments.seconds;
    this.#index++;
    void this.#segments.at(this.#index); // ready before it is needed
  }

  leave() {
    clearInterval(this.#timer);
    this.#timer = undefined;
    this.#gain.gain.cancelScheduledValues(this.#ctx.currentTime);
    this.#gain.gain.setTargetAtTime(0, this.#ctx.currentTime, OUT_SECONDS / 4);
    setTimeout(() => this.#gain.disconnect(), OUT_SECONDS * 1500);
  }
}

export class MusicPlayer {
  #ctx = null;
  #out = null;
  #piece = null;
  #volume = 1;

  /** The score that plays, or null. */
  get playing() {
    return this.#piece?.score ?? null;
  }

  /** From a click the first time: browsers refuse sound before one. */
  play(score) {
    if (this.playing === score) return;
    this.#ctx ??= new AudioContext({ latencyHint: 'playback' });
    this.#out ??= new GainNode(this.#ctx, { gain: this.#volume });
    this.#out.connect(this.#ctx.destination);
    void this.#ctx.resume();
    this.#piece?.leave();
    this.#piece = new Piece(this.#ctx, this.#out, score);
  }

  stop() {
    this.#piece?.leave();
    this.#piece = null;
    setTimeout(() => !this.#piece && void this.#ctx?.suspend(), OUT_SECONDS * 1500); // silent costs nothing
  }

  /** 0..1 */
  set volume(share) {
    this.#volume = share;
    if (this.#out) this.#out.gain.setTargetAtTime(share, this.#ctx.currentTime, 0.05);
  }
}
