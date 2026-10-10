// The page background: the home page's sky, calmer (fewer, fainter particles, no cursor push). Sets
// body[data-period] with the home page's time-of-day thresholds (public/home-clock.js periodOf) so both
// pages share the same colours at the same hour. Canvas at devicePixelRatio, paused while the tab is
// hidden, drawn once and left still when the OS asks for reduced motion.
// To be shared with the home page by the design system step (owner's decision 10/10/2026: later).
const LINK_DISTANCE = 110;
const MAX_PARTICLES = 50;
const AREA_PER_PARTICLE = 30_000;

export function periodKey(hour: number): 'night' | 'dawn' | 'day' | 'dusk' {
  if (hour < 5 || hour >= 22) return 'night';
  if (hour < 8) return 'dawn';
  if (hour < 14) return 'day';
  return 'dusk';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

export function startAmbientSky(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0;
  let h = 0;
  let particles: Particle[] = [];
  let color = '';
  let frame = 0;

  const setPeriod = () => {
    document.body.dataset['period'] = periodKey(new Date().getHours());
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
    particles = Array.from({ length: Math.round(Math.min(MAX_PARTICLES, (w * h) / AREA_PER_PARTICLE)) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.12,
      vy: -0.04 - Math.random() * 0.12, // drift upwards
      r: 0.6 + Math.random() * 1.3,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function draw(t: number) {
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    for (const p of particles) {
      if (!still) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -5) Object.assign(p, { y: h + 5, x: Math.random() * w });
        if (p.x < -5) p.x = w + 5;
        if (p.x > w + 5) p.x = -5;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${color},${(0.25 + 0.35 * Math.sin(t / 900 + p.phase) ** 2).toFixed(3)})`;
      ctx.fill();
    }
    ctx.lineWidth = 0.7;
    for (let i = 0; i < particles.length; i += 1) {
      for (let j = i + 1; j < particles.length; j += 1) {
        const a = particles[i] as Particle;
        const b = particles[j] as Particle;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > LINK_DISTANCE) continue;
        ctx.strokeStyle = `rgba(${color},${((1 - d / LINK_DISTANCE) * 0.1).toFixed(3)})`;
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
  setInterval(setPeriod, 60_000);
  resize();
  window.addEventListener('resize', () => {
    resize();
    if (still) draw(0);
  });
  if (still) return draw(0);
  frame = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    if (!document.hidden) frame = requestAnimationFrame(loop);
  });
}
