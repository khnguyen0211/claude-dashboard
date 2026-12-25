// How each falling piece looks: one line per sprite. Its picture or shape is in soft-dots.js, season-shapes.js or
// festival-shapes.js.
import { bat, blossom, heart, lantern } from './festival-shapes.js';
import { leaf, petal, seed } from './season-shapes.js';
import { flake, glow, shade } from './soft-dots.js';

/** Snow and fireflies are pictures drawn once; the rest are shapes, drawn at (0, 0), turned and faded already.
 *  `turn`: 'over' = turns over as it falls; a number = hangs and sways so far (radians). */
const SPRITES = {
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
export function drawPiece(pen, name, p, { lying = false, onPaper = false } = {}) {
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
