// Table rows that moved (sorted, filtered, a project folded) slide from where they were to where they are, new ones fade in
// (plan 11): the eye keeps the row it was on. Only transform / opacity; nothing when the OS asks for reduced motion.
import type { ReactiveController, ReactiveControllerHost } from 'lit';

const MOVE_MS = 300;
const EASE = 'cubic-bezier(.2,.8,.2,1)';

export class RowMotion implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  #before: Map<string, number> | null = null;

  constructor(host: ReactiveControllerHost & HTMLElement) {
    this.#host = host;
    host.addController(this);
  }

  #rows(): HTMLElement[] {
    return [...this.#host.querySelectorAll<HTMLElement>('tr[data-key]')];
  }

  /** Call right before the change the owner asked for: background refreshes do not move rows under the eyes. */
  capture(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.#before = new Map(this.#rows().map((r) => [r.dataset['key'] ?? '', r.getBoundingClientRect().top]));
  }

  hostUpdated(): void {
    const before = this.#before;
    if (!before) return;
    this.#before = null;
    for (const row of this.#rows()) {
      const top = row.getBoundingClientRect().top;
      if (top > innerHeight) break; // below the fold: nobody sees it
      const was = before.get(row.dataset['key'] ?? '');
      if (was === undefined) row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOVE_MS });
      else if (Math.abs(was - top) > 1) {
        row.animate([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], { duration: MOVE_MS, easing: EASE });
      }
    }
  }
}
