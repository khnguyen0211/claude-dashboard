// Draws the snow of a ledge (snow-pile.ts) as one soft cap over its upper edge: light from above, a cool underside, a little grain.
import { STEP, type SnowPile } from './snow-pile.ts';

/** The cap laps over the edge, and has room above it. */
const LAP = 5;
const ROOM = 40;

let grain: CanvasPattern | null = null;
function grainOf(pen: CanvasRenderingContext2D): CanvasPattern | null {
  if (grain) return grain;
  const tile = Object.assign(document.createElement('canvas'), { width: 96, height: 96 });
  const dots = tile.getContext('2d');
  if (!dots) return null;
  for (let i = 0; i < 900; i++) {
    dots.fillStyle = i % 2 ? 'rgb(120 150 175 / .16)' : 'rgb(255 255 255 / .5)';
    dots.fillRect(Math.random() * 96, Math.random() * 96, 1, 1);
  }
  grain = pen.createPattern(tile, 'repeat');
  return grain;
}

/** A canvas of its own per ledge, drawn again only when the snow changed. */
export class SnowCap {
  readonly #canvas = document.createElement('canvas');
  #dark = false;

  draw(pen: CanvasRenderingContext2D, pile: SnowPile, box: DOMRect, scale: number, dark: boolean, alpha: number): void {
    if (pile.dirty || dark !== this.#dark) this.#paint(pile, box.width, scale, dark);
    pen.globalAlpha = alpha;
    pen.drawImage(this.#canvas, box.left - 6, box.top - ROOM, box.width + 12, ROOM + 14);
    pen.globalAlpha = 1;
  }

  #paint(pile: SnowPile, width: number, scale: number, dark: boolean): void {
    Object.assign(this.#canvas, { width: Math.ceil((width + 12) * scale), height: Math.ceil((ROOM + 14) * scale) });
    this.#dark = dark;
    pile.dirty = false;
    const pen = this.#canvas.getContext('2d');
    if (!pen) return;
    pen.setTransform(scale, 0, 0, scale, 6 * scale, ROOM * scale);
    const { heights } = pile;
    const x = (i: number): number => (i * width) / (heights.length - 1);
    const thick = (i: number): number => Math.min(1, (heights[i] ?? 0) / 4);
    pen.beginPath();
    pen.moveTo(-2, 2);
    for (let i = 0; i < heights.length; i++) {
      const [here, next] = [-(heights[i] ?? 0), -(heights[i + 1] ?? heights[i] ?? 0)];
      pen.quadraticCurveTo(x(i), here, (x(i) + x(Math.min(i + 1, heights.length - 1))) / 2, (here + next) / 2);
    }
    pen.lineTo(width + 2, 2);
    for (let i = heights.length - 1; i >= 0; i -= 2) pen.lineTo(x(i), (LAP - 1.5 + 1.6 * Math.sin(i * STEP * 0.06)) * thick(i));
    pen.closePath();
    const light = pen.createLinearGradient(0, -Math.max(...heights, 6), 0, LAP);
    for (const [at, colour] of dark
      ? ([
          [0, '#e3ecf5'],
          [0.55, '#b9cbdc'],
          [1, '#8ca5bd'],
        ] as const)
      : ([
          [0, '#ffffff'],
          [0.55, '#f1f6fa'],
          [1, '#c6d8e5'],
        ] as const))
      light.addColorStop(at, colour);
    pen.shadowColor = 'rgb(8 34 48 / .34)';
    pen.shadowBlur = 5 * scale;
    pen.shadowOffsetY = 1.5 * scale;
    pen.fillStyle = light;
    pen.fill();
    pen.shadowColor = 'transparent';
    const texture = grainOf(pen);
    if (texture) {
      pen.fillStyle = texture;
      pen.fill();
    }
  }
}
