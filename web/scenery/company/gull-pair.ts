// Two gulls side by side on a key (Valentine, plan 13). Now and then a small heart rises between them, more of them while the pointer is
// near: these two do not fly off.
import { heart } from '../sprites/festival-shapes.ts';
import type { Sky } from '../weather/falling.ts';
import type { Company, Spot } from './company-contract.ts';
import { sittingGull } from './gull-drawing.ts';

const RISE_SECONDS = 2.6;
const EVERY_SECONDS = 5;
const EVERY_SECONDS_NEAR = 0.7;
const NEAR = 90;

export class GullPair implements Company {
  #time = 0;
  #next = 1.5;
  #hearts: Array<{ age: number; readonly side: number }> = [];

  draw(pen: CanvasRenderingContext2D, _sky: Sky, perch: Spot | null, pointer: Spot | null, seconds: number): void {
    if (!perch) return;
    this.#time += seconds;
    const [t, x, y, shown] = [this.#time, perch.x - 14, perch.y, pen.globalAlpha];
    const near = pointer !== null && Math.hypot(pointer.x - x, pointer.y - y + 14) < NEAR;
    this.#next = Math.min(this.#next - seconds, near ? EVERY_SECONDS_NEAR : EVERY_SECONDS);
    if (this.#next <= 0) {
      this.#hearts.push({ age: 0, side: Math.random() - 0.5 });
      this.#next = near ? EVERY_SECONDS_NEAR : EVERY_SECONDS;
    }
    sittingGull(pen, x - 17, y, 1, 0.5 + 0.5 * Math.sin(t * 2.1));
    sittingGull(pen, x + 17, y, -1, 0.5 + 0.5 * Math.sin(t * 2.1 + 1.4));
    this.#hearts = this.#hearts.filter((h) => (h.age += seconds) < RISE_SECONDS);
    for (const { age, side } of this.#hearts) {
      const share = age / RISE_SECONDS;
      pen.save();
      pen.globalAlpha = shown * Math.min(1, age * 5) * (1 - share * share);
      pen.translate(x + side * 26 * share + Math.sin(age * 3) * 3, y - 32 - 46 * share);
      heart(pen, 7 + 6 * Math.min(1, age * 3), '#ee3f69');
      pen.restore();
    }
  }
}
