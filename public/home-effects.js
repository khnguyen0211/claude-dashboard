// Home page motion: particle "constellation" canvas, cursor spotlight, 3D tilt + glow on tiles.
// Canvas is drawn at devicePixelRatio (crisp), pauses when the tab is hidden, and stays
// static when the OS asks for reduced motion.

const LINK_DISTANCE = 120; // px: particles closer than this get a faint connecting line
const MOUSE_RADIUS = 140;

function readColor(name, fallback) {
  return getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;
}

function startSky(canvas, { reducedMotion }) {
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let particles = [];
  let frame = 0;
  let color = '';
  let colorReadAt = -1e9;
  const mouse = { x: -1e4, y: -1e4 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(90, (w * h) / 16_000));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -0.05 - Math.random() * 0.22, // drift upwards
      r: 0.6 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function draw(t) {
    // The palette changes with the time of day — re-read it about once a second, not every frame
    if (t - colorReadAt > 1000) {
      color = readColor('--particle', '120,110,100');
      colorReadAt = t;
    }
    ctx.clearRect(0, 0, w, h);
    for (const p of particles) {
      if (!reducedMotion) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        // Gentle push away from the cursor
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const d = Math.hypot(dx, dy);
        if (d < MOUSE_RADIUS && d > 0.1) {
          p.x += (dx / d) * (1 - d / MOUSE_RADIUS) * 1.2;
          p.y += (dy / d) * (1 - d / MOUSE_RADIUS) * 1.2;
        }
      }
      const twinkle = 0.45 + 0.55 * Math.sin(t / 900 + p.phase) ** 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${color},${(0.25 + 0.55 * twinkle).toFixed(3)})`;
      ctx.fill();
    }
    // Constellation lines (brighter near the cursor)
    for (let i = 0; i < particles.length; i += 1) {
      for (let j = i + 1; j < particles.length; j += 1) {
        const a = particles[i];
        const b = particles[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > LINK_DISTANCE) continue;
        const nearMouse = Math.hypot((a.x + b.x) / 2 - mouse.x, (a.y + b.y) / 2 - mouse.y) < MOUSE_RADIUS;
        ctx.strokeStyle = `rgba(${color},${((1 - d / LINK_DISTANCE) * (nearMouse ? 0.45 : 0.14)).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  function loop(t) {
    draw(t);
    frame = requestAnimationFrame(loop);
  }

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.x = -1e4; mouse.y = -1e4; });
  if (reducedMotion) return draw(0);
  frame = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    if (!document.hidden) frame = requestAnimationFrame(loop);
  });
}

/** Spotlight follows the cursor (CSS vars on body, updated once per frame). */
function startSpotlight() {
  let pending = null;
  window.addEventListener('pointermove', (e) => {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      document.body.style.setProperty('--sx', `${e.clientX}px`);
      document.body.style.setProperty('--sy', `${e.clientY}px`);
      pending = null;
    });
  }, { passive: true });
}

/** Tiles tilt toward the cursor and a glow follows it along the border. */
function startTileTilt(reducedMotion) {
  for (const tile of document.querySelectorAll('.app-tile')) {
    tile.addEventListener('pointermove', (e) => {
      const r = tile.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      tile.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      tile.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
      if (!reducedMotion) {
        tile.style.setProperty('--rx', `${((0.5 - y) * 7).toFixed(2)}deg`);
        tile.style.setProperty('--ry', `${((x - 0.5) * 9).toFixed(2)}deg`);
      }
    });
    tile.addEventListener('pointerleave', () => {
      tile.style.setProperty('--rx', '0deg');
      tile.style.setProperty('--ry', '0deg');
    });
  }
}

export function startEffects({ reducedMotion }) {
  startSky(document.getElementById('sky'), { reducedMotion });
  startSpotlight();
  startTileTilt(reducedMotion);
}
