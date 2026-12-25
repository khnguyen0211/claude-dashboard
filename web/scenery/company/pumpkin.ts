// A carved pumpkin on a key (Halloween, plan 13): its light flickers, its face follows the pointer, and it hops when the pointer comes close.
import { warmth } from '../sprites/soft-dots.ts';
import type { Sky } from '../weather/falling.ts';
import type { Company, Spot } from './company-contract.ts';

const NEAR = 70;
const HOP_SECONDS = 0.55;
const [WIDE, TALL] = [19, 14.5];

export class Pumpkin implements Company {
  #time = 0;
  #hop = HOP_SECONDS;
  #wasNear = false;
  #look = 0;

  draw(pen: CanvasRenderingContext2D, _sky: Sky, perch: Spot | null, pointer: Spot | null, seconds: number): void {
    if (!perch) return;
    this.#time += seconds;
    this.#hop += seconds;
    const near = pointer !== null && Math.hypot(pointer.x - perch.x, pointer.y - perch.y + 14) < NEAR;
    if (near && !this.#wasNear && this.#hop > HOP_SECONDS) this.#hop = 0;
    this.#wasNear = near;
    const to = pointer ? Math.max(-1, Math.min(1, (pointer.x - perch.x) / 260)) : 0;
    this.#look += (to - this.#look) * Math.min(1, seconds * 7);
    const up = this.#hop < HOP_SECONDS ? Math.sin((this.#hop / HOP_SECONDS) * Math.PI) : 0;
    const flicker = 0.82 + 0.1 * Math.sin(this.#time * 9) + 0.08 * Math.sin(this.#time * 23);
    pen.save();
    pen.translate(perch.x, perch.y - TALL + 1.5 - up * 13);
    pen.rotate(up * 0.12 * (this.#look < 0 ? 1 : -1));
    this.#body(pen);
    this.#shine(pen, flicker);
    this.#face(pen, this.#look * 3.2, flicker);
    pen.restore();
  }

  #body(pen: CanvasRenderingContext2D): void {
    pen.strokeStyle = 'rgb(110 40 6 / .55)';
    pen.lineWidth = 0.9;
    pen.fillStyle = '#5d7a34';
    pen.beginPath(); // the stalk
    pen.moveTo(-2.5, -TALL + 3);
    pen.quadraticCurveTo(-2, -TALL - 5, 4, -TALL - 6.5);
    pen.lineTo(5.5, -TALL - 4);
    pen.quadraticCurveTo(2, -TALL - 3, 2.5, -TALL + 3);
    pen.fill();
    for (const [x, w, colour] of [
      [-11, 8, '#d9650f'],
      [11, 8, '#d9650f'],
      [-6, 9, '#ee7a18'],
      [6, 9, '#ee7a18'],
      [0, 8, '#fb8f2a'],
    ] as const) {
      pen.beginPath();
      pen.ellipse(x, 0, w, TALL - Math.abs(x) * 0.22, 0, 0, 7);
      pen.fillStyle = colour;
      pen.fill();
      pen.stroke();
    }
  }

  #face(pen: CanvasRenderingContext2D, dx: number, light: number): void {
    pen.fillStyle = `rgb(255 ${Math.round(196 + 40 * light)} ${Math.round(70 + 60 * light)})`;
    pen.beginPath();
    for (const side of [-1, 1]) {
      pen.moveTo(dx + side * 9.5, -1.5);
      pen.lineTo(dx + side * 6, -7.5);
      pen.lineTo(dx + side * 2.6, -1.5);
      pen.closePath();
    }
    pen.moveTo(dx - 10.5, 2.5); // a grin with two teeth
    pen.quadraticCurveTo(dx, 14, dx + 10.5, 2.5);
    pen.lineTo(dx + 5.5, 5);
    pen.lineTo(dx + 4, 3.4);
    pen.lineTo(dx + 1.8, 5.8);
    pen.lineTo(dx - 3, 5.8);
    pen.lineTo(dx - 4.6, 3.6);
    pen.lineTo(dx - 6.4, 5);
    pen.closePath();
    pen.strokeStyle = '#7d2f04'; // the cut edge: the face must read in daylight too
    pen.lineWidth = 2;
    pen.stroke();
    pen.fill();
  }

  #shine(pen: CanvasRenderingContext2D, light: number): void {
    const shown = pen.globalAlpha;
    pen.globalAlpha = shown * light * 0.8;
    pen.drawImage(warmth(), -WIDE * 1.7, -WIDE * 1.7, WIDE * 3.4, WIDE * 3.4);
    pen.globalAlpha = shown;
  }
}
