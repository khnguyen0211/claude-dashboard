// The shapes of the festivals (plan 13), drawn at (0, 0): lantern, heart, blossom, bat.
import { warmth } from './soft-dots.ts';

type Pen = CanvasRenderingContext2D;

/** A paper lantern, or a star in a ring (every third one), with a light in it. */
export function lantern(pen: Pen, size: number, colour: string, star: boolean): void {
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

export function heart(pen: Pen, size: number, colour: string): void {
  pen.beginPath();
  pen.moveTo(0, size * 0.48);
  pen.bezierCurveTo(-size * 0.72, 0, -size * 0.5, -size * 0.62, 0, -size * 0.22);
  pen.bezierCurveTo(size * 0.5, -size * 0.62, size * 0.72, 0, 0, size * 0.48);
  pen.fillStyle = colour;
  pen.fill();
  pen.strokeStyle = 'rgb(140 20 60 / .3)';
  pen.lineWidth = 0.7;
  pen.stroke();
  pen.beginPath();
  pen.ellipse(-size * 0.2, -size * 0.16, size * 0.1, size * 0.06, -0.7, 0, 7);
  pen.fillStyle = 'rgb(255 255 255 / .6)';
  pen.fill();
}

/** Five round petals, a darker heart, a few stamens: apricot when yellow, peach when pink. */
export function blossom(pen: Pen, size: number, colour: string): void {
  pen.fillStyle = colour;
  pen.strokeStyle = 'rgb(150 70 20 / .28)';
  pen.lineWidth = 0.7;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    pen.beginPath();
    pen.ellipse(Math.sin(a) * size * 0.27, -Math.cos(a) * size * 0.27, size * 0.19, size * 0.25, a, 0, 7);
    pen.fill();
    pen.stroke();
  }
  pen.fillStyle = 'rgb(190 70 20 / .85)';
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.5) * Math.PI * 2) / 5;
    pen.beginPath();
    pen.arc(Math.sin(a) * size * 0.15, -Math.cos(a) * size * 0.15, size * 0.035, 0, 7);
    pen.fill();
  }
  pen.beginPath();
  pen.arc(0, 0, size * 0.075, 0, 7);
  pen.fill();
}

/** `flap` -1 (wings down) .. 1 (up). */
export function bat(pen: Pen, size: number, colour: string, flap: number): void {
  const [tip, elbow] = [-size * 0.26 * flap, -size * 0.2 - size * 0.08 * flap];
  pen.fillStyle = colour;
  pen.beginPath();
  for (const side of [-1, 1]) {
    pen.moveTo(0, -size * 0.06);
    pen.quadraticCurveTo(side * size * 0.12, elbow * 0.6, side * size * 0.26, elbow);
    pen.quadraticCurveTo(side * size * 0.46, elbow + tip * 0.4, side * size * 0.6, tip + size * 0.06);
    pen.quadraticCurveTo(side * size * 0.46, tip * 0.5 + size * 0.02, side * size * 0.4, size * 0.12 + tip * 0.4);
    pen.quadraticCurveTo(side * size * 0.3, size * 0.02, side * size * 0.2, size * 0.13);
    pen.quadraticCurveTo(side * size * 0.12, size * 0.05, 0, size * 0.16);
  }
  pen.fill();
  pen.beginPath();
  pen.ellipse(0, 0, size * 0.075, size * 0.16, 0, 0, 7);
  pen.moveTo(-size * 0.075, -size * 0.1);
  pen.lineTo(-size * 0.06, -size * 0.25);
  pen.lineTo(0, -size * 0.15);
  pen.lineTo(size * 0.06, -size * 0.25);
  pen.lineTo(size * 0.075, -size * 0.1);
  pen.fill();
}
