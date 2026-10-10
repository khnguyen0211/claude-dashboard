// Entry of the home page (/): clock, the shared sky (full preset), a spotlight that follows the cursor,
// app tiles that tilt toward it, and the passkey gate in front of each tile's protected page.
import { ApiClient } from '../shared/api-client.ts';
import { HOME_SKY, startAmbientSky } from '../shared/ambient-sky.ts';
import { followPointer } from '../shared/pointer-follow.ts';
import { startClock } from './home-clock.ts';
import { PasskeyGate } from './passkey-gate.ts';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
startClock({ reducedMotion });
startAmbientSky(document.getElementById('sky') as HTMLCanvasElement, HOME_SKY);

// Spotlight follows the cursor (CSS vars on body, updated once per frame)
let pending = 0;
window.addEventListener(
  'pointermove',
  (e) => {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      document.body.style.setProperty('--sx', `${e.clientX}px`);
      document.body.style.setProperty('--sy', `${e.clientY}px`);
      pending = 0;
    });
  },
  { passive: true },
);

const apps = document.querySelector<HTMLElement>('.apps');
if (apps) followPointer(apps, '.app-tile', { maxTiltX: 3.5, maxTiltY: 4.5 });

// The gate's own errors are shown in the gate: a 401 here must not "go back home" (this IS home)
const gate = new PasskeyGate(new ApiClient({ onUnauthorized: () => {} }));
void gate.showLockState();
for (const tile of document.querySelectorAll<HTMLElement>('.app-tile[data-target]')) {
  tile.addEventListener('click', () => void gate.open(tile.dataset['target'] ?? '/manage/'));
}
