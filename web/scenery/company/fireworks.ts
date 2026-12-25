// Fireworks far over the sea (Tet, plan 13): one rises every few seconds, opens, its sparks sink and go out. Only where there is a sea:
// not behind the tables of the managed pages.
import { warmth } from '../sprites/soft-dots.ts';
import type { Sky } from '../weather/falling.ts';
import type { Company, Spot } from './company-contract.ts';

const RISE_SECONDS = 1.3;
const OPEN_SECONDS = 2.4;
const PAUSE_SECONDS = [1.6, 4.5] as const;
const SPARKS = 96;
/** A spark's tail: where it was so many seconds ago. */
const TAIL_SECONDS = 0.16;
const DOUBLE = 0.35;
const COLOURS = ['#ffd45e', '#ff6a5a', '#ff9ec0', '#ffe9a8', '#8fe0c8'] as const;

interface Spark {
  readonly angle: number;
  /** Share of the shell's reach: seen from the side a ball of sparks is fuller in the middle. */
  readonly far: number;
  readonly inner: boolean;
  readonly twinkle: number;
}

interface Shell {
  readonly x: number;
  readonly top: number;
  readonly reach: number;
  readonly colour: string;
  readonly core: string;
  readonly sparks: readonly Spark[];
  age: number;
}

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)] as T;

export class Fireworks implements Company {
  #shells: Shell[] = [];
  #next = 0.8;

  draw(pen: CanvasRenderingContext2D, sky: Sky, _perch: Spot | null, _pointer: Spot | null, seconds: number): void {
    if (sky.horizon >= sky.height || !seconds) return;
    this.#next -= seconds;
    if (this.#next <= 0) {
      this.#next = PAUSE_SECONDS[0] + Math.random() * (PAUSE_SECONDS[1] - PAUSE_SECONDS[0]);
      this.#shells.push(this.#shell(sky));
      if (Math.random() < DOUBLE) this.#shells.push({ ...this.#shell(sky), age: -0.35 });
    }
    const shown = pen.globalAlpha;
    pen.save();
    pen.globalCompositeOperation = 'lighter';
    this.#shells = this.#shells.filter((s) => (s.age += seconds) < RISE_SECONDS + OPEN_SECONDS);
    for (const s of this.#shells) {
      if (s.age < 0) continue;
      if (s.age < RISE_SECONDS) this.#rising(pen, s, sky.horizon, shown);
      else this.#open(pen, s, s.age - RISE_SECONDS, shown);
    }
    pen.restore();
  }

  /** Between the clock and the tower, where the sky is free, and above the hills. */
  #shell({ width, horizon }: Sky): Shell {
    const reach = Math.min(120, width * 0.11) * (0.6 + Math.random() * 0.5);
    const x = width * (0.46 + Math.random() * 0.16);
    const sparks = Array.from({ length: SPARKS }, (_, i) => ({
      angle: Math.random() * Math.PI * 2,
      far: Math.sqrt(1 - Math.pow(Math.random(), 2)) * (i % 3 ? 1 : 0.55),
      inner: i % 3 === 0,
      twinkle: Math.random() * 6,
    }));
    return { x, top: horizon * (0.3 + Math.random() * 0.35), reach, colour: pick(COLOURS), core: pick(COLOURS), sparks, age: 0 };
  }

  #rising(pen: CanvasRenderingContext2D, { x, top, age }: Shell, from: number, shown: number): void {
    const share = 1 - Math.pow(1 - age / RISE_SECONDS, 2);
    const y = from + (top - from) * share;
    pen.globalAlpha = shown * 0.8;
    pen.strokeStyle = '#ffdf9a';
    pen.lineWidth = 1.4;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x, Math.min(from, y + 26 * (1 - share) + 3));
    pen.stroke();
  }

  #open(pen: CanvasRenderingContext2D, { x, top, reach, colour, core, sparks }: Shell, age: number, shown: number): void {
    const share = age / OPEN_SECONDS;
    const flash = reach * 2.8 * Math.max(0, 1 - share * 3.5);
    pen.globalAlpha = shown;
    if (flash) pen.drawImage(warmth(), x - flash / 2, top - flash / 2, flash, flash);
    /** Fast at first, then the air stops it and it sinks. */
    const at = (spark: Spark, t: number): Spot => {
      const r = reach * spark.far * (1 - Math.exp(-Math.max(0, t) * 2.6));
      return { x: x + Math.cos(spark.angle) * r, y: top + Math.sin(spark.angle) * r + 15 * t * t };
    };
    pen.lineCap = 'round';
    pen.lineWidth = 1.9 - 0.9 * share;
    for (const inner of [false, true]) {
      pen.strokeStyle = inner ? core : colour;
      for (const spark of sparks) {
        if (spark.inner !== inner) continue;
        const sparkle = share < 0.45 ? 1 : 0.55 + 0.45 * Math.sin(age * 16 + spark.twinkle);
        pen.globalAlpha = shown * Math.pow(1 - share, 1.1) * sparkle;
        const [tail, head] = [at(spark, age - TAIL_SECONDS), at(spark, age)];
        pen.beginPath();
        pen.moveTo(tail.x, tail.y);
        pen.lineTo(head.x, head.y + 0.1);
        pen.stroke();
      }
    }
  }
}
