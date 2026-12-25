// How each falling piece looks (plan 13): one line per sprite. Its picture or shape is in soft-dots.ts, season-shapes.ts or
// festival-shapes.ts.
import type { SpriteName } from '../scenery.ts';
import type { Piece } from '../weather/falling.ts';
import { bat, blossom, heart, lantern } from './festival-shapes.ts';
import { leaf, petal, seed } from './season-shapes.ts';
import { flake, glow, shade } from './soft-dots.ts';

type Pen = CanvasRenderingContext2D;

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
  heart: { shape: (pen, p) => heart(pen, p.size, p.colour), turn: 0.5 },
  blossom: { shape: (pen, p) => blossom(pen, p.size, p.colour), turn: 'over' },
  bat: { shape: (pen, p) => bat(pen, p.size, p.colour, Math.sin(p.phase * 9)), turn: 0.14 },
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
