// How each falling piece looks (plan 13). Snow and fireflies are small soft dots drawn once; petals, leaves and seeds are shapes that
// turn over as they fall.
import type { SpriteName } from '../scenery.ts';
import type { Piece } from '../weather/falling.ts';

type Pen = CanvasRenderingContext2D;

function dot(size: number, stops: ReadonlyArray<readonly [number, string]>): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  if (!pen) return canvas;
  const soft = pen.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, colour] of stops) soft.addColorStop(at, colour);
  pen.fillStyle = soft;
  pen.fillRect(0, 0, size, size);
  return canvas;
}

const dots = new Map<string, HTMLCanvasElement>();
function cached(name: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
  const known = dots.get(name) ?? make();
  dots.set(name, known);
  return known;
}

/** White, with a cool rim: it must show on a pale sky as well. */
const flake = (): HTMLCanvasElement =>
  cached('flake', () =>
    dot(32, [
      [0, '#fff'],
      [0.34, '#fff'],
      [0.6, 'rgb(196 216 232 / .7)'],
      [1, 'rgb(120 160 190 / 0)'],
    ]),
  );
/** On a white page: a soft shade instead, a white dot would only show its rim. */
const shade = (): HTMLCanvasElement =>
  cached('shade', () =>
    dot(32, [
      [0, 'rgb(158 188 208 / .85)'],
      [0.4, 'rgb(172 199 216 / .7)'],
      [1, 'rgb(172 199 216 / 0)'],
    ]),
  );
const glow = (): HTMLCanvasElement =>
  cached('glow', () =>
    dot(48, [
      [0, '#fdffd6'],
      [0.16, '#eaff8a'],
      [0.4, 'rgb(190 240 80 / .32)'],
      [1, 'rgb(160 230 60 / 0)'],
    ]),
  );

const warmth = (): HTMLCanvasElement =>
  cached('warmth', () =>
    dot(96, [
      [0, 'rgb(255 196 92 / .55)'],
      [0.45, 'rgb(255 160 70 / .2)'],
      [1, 'rgb(255 140 60 / 0)'],
    ]),
  );

function petal(pen: Pen, size: number, colour: string): void {
  pen.beginPath();
  pen.moveTo(0, size * 0.55);
  pen.bezierCurveTo(-size * 0.62, size * 0.2, -size * 0.5, -size * 0.55, -size * 0.12, -size * 0.52);
  pen.lineTo(0, -size * 0.36);
  pen.lineTo(size * 0.12, -size * 0.52);
  pen.bezierCurveTo(size * 0.5, -size * 0.55, size * 0.62, size * 0.2, 0, size * 0.55);
  pen.fillStyle = colour;
  pen.fill();
  pen.strokeStyle = 'rgb(176 62 104 / .28)';
  pen.lineWidth = 0.7;
  pen.stroke();
}

function leaf(pen: Pen, size: number, colour: string): void {
  pen.beginPath();
  pen.moveTo(0, -size * 0.6);
  pen.bezierCurveTo(size * 0.52, -size * 0.28, size * 0.4, size * 0.3, 0, size * 0.46);
  pen.bezierCurveTo(-size * 0.4, size * 0.3, -size * 0.52, -size * 0.28, 0, -size * 0.6);
  pen.fillStyle = colour;
  pen.fill();
  pen.beginPath();
  pen.moveTo(0, -size * 0.46);
  pen.lineTo(0, size * 0.72);
  pen.strokeStyle = 'rgb(92 34 10 / .5)';
  pen.lineWidth = Math.max(0.7, size * 0.06);
  pen.stroke();
}

function seed(pen: Pen, size: number): void {
  pen.strokeStyle = 'rgb(255 255 255 / .92)';
  pen.lineWidth = 0.8;
  pen.beginPath();
  for (let a = -1.25; a <= 1.26; a += 0.42) {
    pen.moveTo(0, 0);
    pen.lineTo(Math.sin(a) * size * 0.6, -Math.cos(a) * size * 0.6);
  }
  pen.moveTo(0, 0);
  pen.lineTo(0, size * 0.55);
  pen.stroke();
  pen.fillStyle = '#6b5a3c';
  pen.fillRect(-0.7, size * 0.5, 1.4, 2.6);
}

/** A paper lantern, or a star in a ring (every third one), with a light in it. */
function lantern(pen: Pen, size: number, colour: string, star: boolean): void {
  const halo = warmth();
  pen.drawImage(halo, -size * 1.5, -size * 1.5, size * 3, size * 3);
  pen.fillStyle = colour;
  pen.strokeStyle = 'rgb(120 40 10 / .5)';
  pen.lineWidth = Math.max(0.7, size * 0.035);
  pen.beginPath();
  if (star) {
    for (let i = 0; i < 10; i++) {
      const [r, a] = [size * (i % 2 ? 0.2 : 0.48), (i * Math.PI) / 5];
      pen.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
    }
    pen.closePath();
  } else pen.ellipse(0, 0, size * 0.42, size * 0.36, 0, 0, 7);
  pen.fill();
  pen.stroke();
  pen.beginPath();
  if (star) pen.arc(0, 0, size * 0.52, 0, 7);
  else {
    pen.ellipse(0, 0, size * 0.2, size * 0.36, 0, 0, 7);
    pen.moveTo(-size * 0.17, -size * 0.36);
    pen.lineTo(size * 0.17, -size * 0.36);
    pen.moveTo(-size * 0.17, size * 0.36);
    pen.lineTo(size * 0.17, size * 0.36);
  }
  pen.moveTo(0, size * (star ? 0.52 : 0.36));
  pen.lineTo(0, size * 0.74);
  pen.stroke();
  const light = pen.createRadialGradient(0, size * 0.06, 0, 0, size * 0.06, size * 0.4);
  light.addColorStop(0, 'rgb(255 244 190 / .85)');
  light.addColorStop(1, 'rgb(255 220 120 / 0)');
  pen.fillStyle = light;
  pen.fillRect(-size * 0.42, -size * 0.36, size * 0.84, size * 0.72);
}

/** Drawn at (0, 0), turned and faded already. */
type Shape = (pen: Pen, piece: Piece) => void;
/** Snow and fireflies are pictures drawn once; the rest are shapes. */
type Sprite =
  | { readonly picture: (onPaper: boolean) => HTMLCanvasElement; readonly times: number; readonly alpha: (p: Piece) => number }
  | { readonly shape: Shape; /** Turns over as it falls, or hangs and sways so far (radians). */ readonly turn: 'over' | number };

const SPRITES: Readonly<Record<SpriteName, Sprite>> = {
  snow: { picture: (onPaper) => (onPaper ? shade() : flake()), times: 2.1, alpha: (p) => 0.72 + 0.28 * p.depth },
  firefly: { picture: () => glow(), times: 7, alpha: (p) => Math.pow(0.5 + 0.5 * Math.sin(p.phase * 2.6), 2) },
  petal: { shape: (pen, p) => petal(pen, p.size, p.colour), turn: 'over' },
  leaf: { shape: (pen, p) => leaf(pen, p.size, p.colour), turn: 'over' },
  seed: { shape: (pen, p) => seed(pen, p.size), turn: 0.35 },
  lantern: { shape: (pen, p) => lantern(pen, p.size, p.colour, p.spin > 0.4), turn: 0.1 },
};

/** `lying` = at rest on a ledge: flat, no more turning over. `onPaper` = it falls over a white page. */
export function drawPiece(pen: Pen, name: SpriteName, p: Piece, { lying = false, onPaper = false } = {}): void {
  const sprite = SPRITES[name];
  if ('picture' in sprite) {
    const size = p.size * sprite.times;
    pen.globalAlpha = p.alpha * sprite.alpha(p);
    pen.drawImage(sprite.picture(onPaper), p.x - size / 2, p.y - size / 2, size, size);
  } else {
    pen.save();
    pen.globalAlpha = p.alpha * (0.7 + 0.3 * p.depth);
    pen.translate(p.x, p.y);
    const { turn } = sprite;
    pen.rotate(turn === 'over' ? p.turn : Math.sin(p.phase) * turn);
    if (turn === 'over') pen.scale(1, lying ? 0.55 : 0.35 + 0.65 * Math.abs(Math.cos(p.phase * 1.3)));
    sprite.shape(pen, p);
    pen.restore();
  }
  pen.globalAlpha = 1;
}
