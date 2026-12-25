// Small soft lights and flakes, each drawn once and then used as a picture (plan 13).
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
export const flake = (): HTMLCanvasElement =>
  cached('flake', () =>
    dot(32, [
      [0, '#fff'],
      [0.34, '#fff'],
      [0.6, 'rgb(196 216 232 / .7)'],
      [1, 'rgb(120 160 190 / 0)'],
    ]),
  );
/** On a white page: a soft shade instead, a white dot would only show its rim. */
export const shade = (): HTMLCanvasElement =>
  cached('shade', () =>
    dot(32, [
      [0, 'rgb(158 188 208 / .85)'],
      [0.4, 'rgb(172 199 216 / .7)'],
      [1, 'rgb(172 199 216 / 0)'],
    ]),
  );
export const glow = (): HTMLCanvasElement =>
  cached('glow', () =>
    dot(48, [
      [0, '#fdffd6'],
      [0.16, '#eaff8a'],
      [0.4, 'rgb(190 240 80 / .32)'],
      [1, 'rgb(160 230 60 / 0)'],
    ]),
  );

export const warmth = (): HTMLCanvasElement =>
  cached('warmth', () =>
    dot(96, [
      [0, 'rgb(255 196 92 / .55)'],
      [0.45, 'rgb(255 160 70 / .2)'],
      [1, 'rgb(255 140 60 / 0)'],
    ]),
  );
