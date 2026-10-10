// SVG connectors between the tiers of the setup map, measured from the laid-out HTML boxes
// (re-run whenever the layout changes). Account -> Global (how the account uses ~/.claude),
// Global -> Projects ("inherited in every project").
import { esc } from '../../shared/html-escape.ts';
import type { SetupView } from './setup-map-view-model.ts';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rectIn(el: Element, origin: DOMRect): Rect {
  const r = el.getBoundingClientRect();
  return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
}

/** Smooth vertical curve from (x1,y1) down to (x2,y2) with a label at its middle. */
function wire(x1: number, y1: number, x2: number, y2: number, label: string, cls: string): string {
  const my = (y1 + y2) / 2;
  const path = `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2 - 6}`;
  return (
    `<path class="sm-wire ${cls}" d="${path}" marker-end="url(#sm-arrow)"/>` +
    `<text class="sm-wire-label" x="${(x1 + x2) / 2}" y="${my + 4}" text-anchor="middle">${esc(label)}</text>`
  );
}

export function drawWires(diagram: Element | null, view: SetupView): void {
  const svg = diagram?.querySelector('.sm-wires');
  if (!diagram || !svg) return;
  const origin = diagram.getBoundingClientRect();
  svg.setAttribute('width', String(origin.width));
  svg.setAttribute('height', String(origin.height));
  const globalBox = diagram.querySelector('.sm-global');
  const globalHead = diagram.querySelector('[data-tier="global"] .sm-tier-head');
  const projectsHead = diagram.querySelector('[data-tier="projects"] .sm-tier-head');
  if (!globalBox || !globalHead) return;
  const g = rectIn(globalBox, origin);
  const gh = rectIn(globalHead, origin); // wires stop above the tier title, never across it
  const parts = [
    `<defs><marker id="sm-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>`,
  ];

  const accounts = [...diagram.querySelectorAll('.sm-account')];
  accounts.forEach((el, i) => {
    const a = rectIn(el, origin);
    const lit = !diagram.classList.contains('has-focus') || el.classList.contains('is-focus');
    // Arrive side by side above the tier title so wires don't overlap
    const spread = Math.min(70, gh.w / 2);
    const tx = gh.x + gh.w / 2 + (accounts.length > 1 ? (i / (accounts.length - 1) - 0.5) * 2 * spread : 0);
    parts.push(wire(a.x + a.w / 2, a.y + a.h, tx, gh.y - 2, view.accounts[i]?.link || '', lit ? '' : 'is-dim'));
  });
  if (projectsHead) {
    const p = rectIn(projectsHead, origin);
    parts.push(wire(g.x + g.w / 2, g.y + g.h, g.x + g.w / 2, p.y, 'kế thừa ở mọi dự án', ''));
  }
  svg.innerHTML = parts.join('');
}
