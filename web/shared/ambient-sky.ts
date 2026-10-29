// The animated sky behind every page: drifting particles joined by faint lines, coloured by the time of
// day (body[data-period], from time-of-day.ts, so all pages share the same sky at the same hour; the
// CSS reads it for the aurora). ONE engine, one preset per page: the home page is the full show, the
// account page a calmer version behind its data. Canvas at devicePixelRatio, paused while the tab is
// hidden, drawn once and left still when the OS asks for reduced motion.
import { periodOf } from './time-of-day.ts';

export interface SkyPreset {
  readonly maxParticles: number;
  /** Screen area (px²) per particle: lower = denser. */
  readonly areaPerParticle: number;
  readonly drift: { readonly x: number; readonly yMin: number; readonly yRange: number };
  readonly radius: { readonly min: number; readonly range: number };
  /** Particle alpha = base + twinkle × (0..1). */
  readonly alpha: { readonly base: number; readonly twinkle: number };
  readonly link: { readonly distance: number; readonly alpha: number };
  /** Particles step aside from the cursor and nearby lines brighten (0 = off). */
  readonly pointer: { readonly radius: number; readonly push: number; readonly linkAlpha: number };
}

export const HOME_SKY: SkyPreset = {
  maxParticles: 90,
  areaPerParticle: 16_000,
  drift: { x: 0.18, yMin: 0.05, yRange: 0.22 },
  radius: { min: 0.6, range: 1.6 },
  alpha: { base: 0.4975, twinkle: 0.3025 }, // = .25 + .55 × (.45 + .55 sin²): the home page as it always was
  link: { distance: 120, alpha: 0.14 },
  pointer: { radius: 140, push: 1.2, linkAlpha: 0.45 },
};

/** Behind data: fewer, fainter, still. */
export const PAGE_SKY: SkyPreset = {
  maxParticles: 50,
  areaPerParticle: 30_000,
  drift: { x: 0.12, yMin: 0.04, yRange: 0.12 },
  radius: { min: 0.6, range: 1.3 },
  alpha: { base: 0.25, twinkle: 0.35 },
  link: { distance: 110, alpha: 0.1 },
  pointer: { radius: 0, push: 0, linkAlpha: 0 },
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

const PERIOD_CHECK_MS = 60_000;

export function startAmbientSky(canvas: HTMLCanvasElement, preset: SkyPreset): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = { x: -1e4, y: -1e4 };
  let w = 0;
  let h = 0;
  let particles: Particle[] = [];
  let color = '';
  let frame = 0;

  const setPeriod = () => {
    document.body.dataset['period'] = periodOf(new Date().getHours()).key;
    color = getComputedStyle(document.body).getPropertyValue('--particle').trim() || '200,200,230';
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { drift, radius } = preset;
    particles = Array.from({ length: Math.round(Math.min(preset.maxParticles, (w * h) / preset.areaPerParticle)) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * drift.x,
      vy: -drift.yMin - Math.random() * drift.yRange, // drift upwards
      r: radius.min + Math.random() * radius.range,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function move(p: Particle) {
    p.x += p.vx;
    p.y += p.vy;
    if (p.y < -10) Object.assign(p, { y: h + 10, x: Math.random() * w });
    if (p.x < -10) p.x = w + 10;
    if (p.x > w + 10) p.x = -10;
    const { radius, push } = preset.pointer;
    if (!radius) return;
    const dx = p.x - mouse.x;
    const dy = p.y - mouse.y;
    const d = Math.hypot(dx, dy);
    if (d < radius && d > 0.1) {
      p.x += (dx / d) * (1 - d / radius) * push;
      p.y += (dy / d) * (1 - d / radius) * push;
    }
  }

  function draw(t: number) {
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    for (const p of particles) {
      if (!still) move(p);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${color},${(preset.alpha.base + preset.alpha.twinkle * Math.sin(t / 900 + p.phase) ** 2).toFixed(3)})`;
      ctx.fill();
    }
    ctx.lineWidth = 0.7;
    const { distance, alpha } = preset.link;
    for (let i = 0; i < particles.length; i += 1) {
      for (let j = i + 1; j < particles.length; j += 1) {
        const a = particles[i] as Particle;
        const b = particles[j] as Particle;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > distance) continue;
        const near = preset.pointer.radius > 0 && Math.hypot((a.x + b.x) / 2 - mouse.x, (a.y + b.y) / 2 - mouse.y) < preset.pointer.radius;
        ctx.strokeStyle = `rgba(${color},${((1 - d / distance) * (near ? preset.pointer.linkAlpha : alpha)).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  const loop = (t: number) => {
    draw(t);
    frame = requestAnimationFrame(loop);
  };

  setPeriod();
  setInterval(setPeriod, PERIOD_CHECK_MS);
  // A UI that does not show the full-page sky (plan 08 "Bàn điều khiển" hides .bg) still gets the period, never the particles
  if (canvas.getClientRects().length === 0) return;
  resize();
  window.addEventListener('resize', () => {
    resize();
    if (still) draw(0);
  });
  if (preset.pointer.radius) {
    window.addEventListener('pointermove', (e) => Object.assign(mouse, { x: e.clientX, y: e.clientY }), { passive: true });
    document.addEventListener('pointerleave', () => Object.assign(mouse, { x: -1e4, y: -1e4 }));
  }
  if (still) return draw(0);
  frame = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    if (!document.hidden) frame = requestAnimationFrame(loop);
  });
}
