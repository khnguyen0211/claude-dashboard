// The shapes the seasons let fall (plan 13), drawn at (0, 0): petal, leaf, dandelion seed.
type Pen = CanvasRenderingContext2D;

export function petal(pen: Pen, size: number, colour: string): void {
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

export function leaf(pen: Pen, size: number, colour: string): void {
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

export function seed(pen: Pen, size: number): void {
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
