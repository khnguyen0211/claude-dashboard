// The seagull of the summer day (plan 13), flying and sitting. Plain shapes, white with grey wings, a cool outline so it shows on a
// pale sky and on a white button.
type Pen = CanvasRenderingContext2D;

const [WHITE, GREY, DARK, BEAK] = ['#ffffff', '#a9bac6', '#2c4450', '#f0a02c'];
const RIM = 'rgb(44 78 96 / .55)';

/** `flap` -1 (wings down) .. 1 (up); `way` 1 = to the right. */
export function flyingGull(pen: Pen, x: number, y: number, span: number, flap: number, way: 1 | -1): void {
  pen.save();
  pen.translate(x, y);
  pen.scale((way * span) / 40, span / 40);
  const [elbow, tip] = [-7 * flap - 3, -10 * flap + 3];
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(side * 1.5, -1);
    pen.quadraticCurveTo(side * 8, elbow - 3, side * 11, elbow);
    pen.quadraticCurveTo(side * 16, (elbow + tip) / 2 - 1, side * 21, tip);
    pen.quadraticCurveTo(side * 14, (elbow + tip) / 2 + 3, side * 10, elbow + 4.5);
    pen.quadraticCurveTo(side * 6, 2.5, side * 1, 2.5);
    pen.closePath();
    pen.fillStyle = side < 0 ? GREY : WHITE;
    pen.fill();
    pen.strokeStyle = RIM;
    pen.lineWidth = 0.7;
    pen.stroke();
    pen.beginPath();
    pen.arc(side * 20, tip + 0.2, 1.3, 0, 7);
    pen.fillStyle = DARK;
    pen.fill();
  }
  pen.beginPath();
  pen.ellipse(0, 1, 6.5, 2.6, 0, 0, 7);
  pen.fillStyle = WHITE;
  pen.fill();
  pen.stroke();
  pen.beginPath();
  pen.moveTo(6, 0);
  pen.lineTo(9, 1);
  pen.lineTo(6, 1.8);
  pen.fillStyle = BEAK;
  pen.fill();
  pen.restore();
}

/** Standing on (x, y); `look` 1 = to the right; `bob` 0..1. */
export function sittingGull(pen: Pen, x: number, y: number, look: 1 | -1, bob: number): void {
  pen.save();
  pen.translate(x, y);
  pen.scale(look, 1);
  pen.strokeStyle = BEAK;
  pen.lineWidth = 1.5;
  pen.beginPath();
  for (const leg of [-1.5, 2.5]) {
    pen.moveTo(leg, -8);
    pen.lineTo(leg + 0.4, 0);
    pen.lineTo(leg + 3, 0);
  }
  pen.stroke();
  pen.translate(0, -bob);
  pen.strokeStyle = RIM;
  pen.lineWidth = 0.9;
  pen.beginPath(); // body and head in one line
  pen.moveTo(-15, -11);
  pen.quadraticCurveTo(-8, -6, 0, -6.5);
  pen.quadraticCurveTo(8, -7, 9.5, -15);
  pen.quadraticCurveTo(14, -17, 13, -22);
  pen.quadraticCurveTo(11, -27, 6, -25.5);
  pen.quadraticCurveTo(2, -24, 2.5, -18.5);
  pen.quadraticCurveTo(-5, -18, -15, -11);
  pen.fillStyle = WHITE;
  pen.fill();
  pen.stroke();
  pen.beginPath(); // folded wing
  pen.moveTo(3, -16);
  pen.quadraticCurveTo(-5, -17.5, -18, -10.5);
  pen.quadraticCurveTo(-8, -7.5, 1, -9.5);
  pen.quadraticCurveTo(5, -12, 3, -16);
  pen.fillStyle = GREY;
  pen.fill();
  pen.beginPath();
  pen.moveTo(-12, -11.8);
  pen.lineTo(-19.5, -10);
  pen.lineTo(-12, -9.6);
  pen.fillStyle = DARK;
  pen.fill();
  pen.beginPath();
  pen.moveTo(12.8, -23);
  pen.lineTo(18.5, -20.8);
  pen.lineTo(12.8, -20);
  pen.fillStyle = BEAK;
  pen.fill();
  pen.beginPath();
  pen.arc(9.8, -22.3, 1.1, 0, 7);
  pen.fillStyle = DARK;
  pen.fill();
  pen.restore();
}
