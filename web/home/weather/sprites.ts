// How each falling piece looks (plan 13). Snow and fireflies are small soft dots drawn once; petals, leaves and seeds are shapes that
// turn over as they fall.
import type { Piece } from './falling.ts';
import type { Kind } from './weather-kinds.ts';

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
const glow = (): HTMLCanvasElement =>
  cached('glow', () =>
    dot(48, [
      [0, '#fdffd6'],
      [0.16, '#eaff8a'],
      [0.4, 'rgb(190 240 80 / .32)'],
      [1, 'rgb(160 230 60 / 0)'],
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

/** `lying` = at rest on a ledge: flat, no more turning over. */
export function drawPiece(pen: Pen, kind: Kind, p: Piece, lying = false): void {
  if (kind === 'snow' || kind === 'firefly') {
    const pulse = kind === 'firefly' ? Math.pow(0.5 + 0.5 * Math.sin(p.phase * 2.6), 2) : 1;
    const size = p.size * (kind === 'firefly' ? 7 : 2.1);
    pen.globalAlpha = p.alpha * pulse * (kind === 'snow' ? 0.72 + 0.28 * p.depth : 1);
    pen.drawImage(kind === 'snow' ? flake() : glow(), p.x - size / 2, p.y - size / 2, size, size);
  } else {
    pen.save();
    pen.globalAlpha = p.alpha * (0.7 + 0.3 * p.depth);
    pen.translate(p.x, p.y);
    pen.rotate(kind === 'seed' ? Math.sin(p.phase) * 0.35 : p.turn);
    if (kind !== 'seed') pen.scale(1, lying ? 0.55 : 0.35 + 0.65 * Math.abs(Math.cos(p.phase * 1.3)));
    if (kind === 'petal') petal(pen, p.size, p.colour);
    else if (kind === 'leaf') leaf(pen, p.size, p.colour);
    else seed(pen, p.size);
    pen.restore();
  }
  pen.globalAlpha = 1;
}
