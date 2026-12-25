// The weather of ONE scenery on a page (plan 13): its pieces in the air, what lies on the ledges, its company. A switch makes a new layer
// that comes in while the old one goes out, so sceneries never have to know each other.
import type { Air } from '../scenery.ts';
import { makeCompany } from '../company/company.ts';
import type { Company, Spot } from '../company/company-contract.ts';
import { drawPiece } from '../sprites/sprites.ts';
import { howMany, newPiece, step, type Piece, type Sky } from './falling.ts';
import { Ledges } from './ledges.ts';
import type { Place } from './places.ts';

const COMES_SECONDS = 1.4;
/** Behind a text a piece larger than this (px) is paler, the more so the larger it is. */
const READABLE = 7;
type Pen = CanvasRenderingContext2D;

export interface Pens {
  /** For the pieces in the air, and for what lies on the page. The same one where nothing is behind. */
  readonly air: Pen;
  readonly rest: Pen;
}

export class WeatherLayer {
  readonly air: Air;
  readonly #place: Place;
  readonly #company: Company | null;
  readonly #ledges: Ledges;
  #pieces: Piece[] = [];
  #thrown: Piece[] = [];
  /** 0 = not there .. 1 = all there. */
  #shown = 0;
  #leaving = false;

  constructor(air: Air, place: Place, sky: Sky) {
    this.air = air;
    this.#place = place;
    this.#company = air.company ? makeCompany(air.company) : null;
    this.#ledges = new Ledges(air, place.restsFrom, !place.behind);
    this.fit(sky);
  }

  /** Another size of the page. */
  fit(sky: Sky): void {
    this.#thrown = [];
    const n = Math.round(howMany(this.air, sky.width, sky.height) * this.#place.amount);
    this.#pieces = Array.from({ length: n }, () => newPiece(this.air, sky, true));
  }

  leave(): void {
    this.#leaving = true;
  }

  get gone(): boolean {
    return this.#leaving && this.#shown <= 0;
  }

  step(sky: Sky, seconds: number, gust: number): void {
    this.#shown = Math.min(1, Math.max(0, this.#shown + ((this.#leaving ? -1 : 1) * seconds) / COMES_SECONDS));
    this.#ledges.measure(seconds);
    const goesOn = (p: Piece): boolean => {
      const before = p.y;
      if (!step(p, this.air, sky, seconds, gust)) return false;
      return p.pushY < -20 || !this.#ledges.catches(p, before);
    };
    this.#pieces = this.#pieces.map((p) => (goesOn(p) ? p : newPiece(this.air, sky, false)));
    this.#thrown = this.#thrown.filter(goesOn);
  }

  draw({ air, rest }: Pens, sky: Sky, scale: number, dark: boolean, pointer: Spot | null, seconds: number): void {
    const shown = this.#shown;
    const { behind } = this.#place;
    const onPaper = behind && !dark;
    for (const p of [...this.#pieces, ...this.#thrown])
      if (behind || !this.#ledges.covers(p.x, p.y))
        drawPiece(air, this.air.sprite, { ...p, alpha: p.alpha * shown * (behind ? Math.min(1, READABLE / p.size) : 1) }, { onPaper });
    this.#ledges.draw(rest, scale, dark, shown, seconds);
    this.#friends(air, sky, pointer, seconds);
  }

  /** Less motion asked for: what lies and who sits, nothing in the air. */
  drawStill({ air, rest }: Pens, sky: Sky, scale: number, dark: boolean): void {
    this.#shown = 1;
    this.#ledges.measure(0.9); // as if it had just come to rest
    this.#ledges.draw(rest, scale, dark, 1, 1);
    this.#friends(air, sky, null, 0);
  }

  #friends(pen: Pen, sky: Sky, pointer: Spot | null, seconds: number): void {
    if (!this.#company) return;
    pen.globalAlpha = this.#shown;
    this.#company.draw(pen, sky, this.#ledges.perch(), pointer, seconds);
    pen.globalAlpha = 1;
  }

  /** The pointer went by at this speed, px/s: it sweeps the ledges and throws up what lay there. */
  sweep(at: Spot, speedX: number, speedY: number, sky: Sky): void {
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
