// Whether the finished picture is bright or dark behind the text marked data-on-sky (plan 12): written on the page's data-tone, so the
// text keeps its contrast at every hour.
import { BRIGHT } from './first-picture.ts';

const [W, H] = [32, 18];
const cell = (v: number, size: number, cells: number): number => Math.min(cells - 1, Math.max(0, Math.floor((v / size) * cells)));
const light = (v: number | undefined): number => Math.pow((v ?? 0) / 255, 2.2);

export function readInk(page: HTMLElement, canvas: HTMLCanvasElement): void {
  const text = page.querySelector('[data-on-sky]');
  const view = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!text || !view) return;
  const [box, t] = [canvas.getBoundingClientRect(), text.getBoundingClientRect()];
  view.drawImage(canvas, 0, 0, W, H);
  const [x, y] = [cell(t.left - box.left, box.width, W), cell(t.top - box.top, box.height, H)];
  const [x2, y2] = [cell(t.right - box.left, box.width, W), cell(t.bottom - box.top, box.height, H)];
  const { data } = view.getImageData(x, y, x2 - x + 1, y2 - y + 1);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += 0.2126 * light(data[i]) + 0.7152 * light(data[i + 1]) + 0.0722 * light(data[i + 2]);
  page.dataset['tone'] = sum / (data.length / 4) > BRIGHT ? 'bright' : 'dark';
}
