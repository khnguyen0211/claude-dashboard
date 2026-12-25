// The weather of ONE scenery on a page: its pieces in the air and what lies on the ledges. A switch makes a new layer
// that comes in while the old one goes out, so sceneries never have to know each other.
import { drawPiece } from '../sprites/sprites.js';
import { howMany, newPiece, step } from './falling.js';
import { Ledges } from './ledges.js';

const COMES_SECONDS = 1.4;
/** Behind a text a piece larger than this (px) is paler, the more so the larger it is. */
const READABLE = 7;

export class WeatherLayer {
  air;
  #place;
  #ledges;
  #pieces = [];
  #thrown = [];
  /** 0 = not there .. 1 = all there. */
  #shown = 0;
  #leaving = false;

  constructor(air, place, sky) {
    this.air = air;
    this.#place = place;
    this.#ledges = new Ledges(air, place.restsFrom, !place.behind);
    this.fit(sky);
  }

  /** Another size of the page. */
  fit(sky) {
    this.#thrown = [];
    const n = Math.round(howMany(this.air, sky.width, sky.height) * this.#place.amount);
    this.#pieces = Array.from({ length: n }, () => newPiece(this.air, sky, true));
  }

  leave() {
    this.#leaving = true;
  }

  get gone() {
    return this.#leaving && this.#shown <= 0;
  }

  step(sky, seconds, gust) {
    this.#shown = Math.min(1, Math.max(0, this.#shown + ((this.#leaving ? -1 : 1) * seconds) / COMES_SECONDS));
    this.#ledges.measure(seconds);
    const goesOn = (p) => {
      const before = p.y;
      if (!step(p, this.air, sky, seconds, gust)) return false;
      return p.pushY < -20 || !this.#ledges.catches(p, before);
    };
    this.#pieces = this.#pieces.map((p) => (goesOn(p) ? p : newPiece(this.air, sky, false)));
    this.#thrown = this.#thrown.filter(goesOn);
  }

  draw({ rest, air }, scale, dark, seconds) {
    const shown = this.#shown;
    const { behind } = this.#place;
    const onPaper = behind && !dark;
    for (const p of [...this.#pieces, ...this.#thrown])
      if (behind || !this.#ledges.covers(p.x, p.y))
        drawPiece(air, this.air.sprite, { ...p, alpha: p.alpha * shown * (behind ? Math.min(1, READABLE / p.size) : 1) }, { onPaper });
    this.#ledges.draw(rest, scale, dark, shown, seconds);
  }

  /** Less motion asked for: what lies, nothing in the air. */
  drawStill({ rest }, scale, dark) {
    this.#shown = 1;
    this.#ledges.measure(0.9); // as if it had just come to rest
    this.#ledges.draw(rest, scale, dark, 1, 1);
  }

  /** The pointer went by at this speed, px/s: it sweeps the ledges and throws up what lay there. */
  sweep(at, speedX, speedY, sky) {
    if (this.#leaving) return;
    for (const { x, y, piece } of this.#ledges.sweep(at.x, at.y, speedX)) {
      const p = piece ?? { ...newPiece(this.air, sky, true), size: 2 + Math.random() * 2.6, depth: 0.8 + Math.random() * 0.2 };
      const push = {
        pushX: Math.max(-260, Math.min(260, speedX * 0.35)) + (Math.random() - 0.5) * 90,
        pushY: -70 - Math.random() * 110 - Math.min(90, Math.abs(speedY) * 0.15),
      };
      this.#thrown.push({ ...p, x, y, alpha: 1, ...push });
    }
  }
}
