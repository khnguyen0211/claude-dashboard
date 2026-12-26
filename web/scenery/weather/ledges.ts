// The upper edges of the page that catch what falls (plan 13). The page marks them, whatever they are: data-ledge on the element itself
// (its value: how high snow may get, px; empty = by its width), data-ledges on a part whose main buttons catch too, data-perch where
// somebody may sit. Snow piles up on them; petals and leaves lie there a while. The pointer sweeps them off.
import type { Spot } from '../company/company-contract.ts';
import type { Air } from '../scenery.ts';
import { drawPiece } from '../sprites/sprites.ts';
import type { Piece } from './falling.ts';
import { SnowCap } from './snow-cap.ts';
import { SnowPile } from './snow-pile.ts';

const WHERE = '[data-ledge], [data-ledges] .btn.primary';
const GROW_EVERY = 0.9;
/** How often the page is searched for ledges; where the known ones are is looked at every time. */
const LOOK_EVERY = 0.2;
const LIE_SECONDS = 45;
const FADE_SECONDS = 4;
const APPEAR_SECONDS = 0.8;
const BRUSH = 24;

interface Lying {
  readonly piece: Piece;
  /** From the ledge's left end. */
  readonly x: number;
  age: number;
}

interface Ledge {
  box: DOMRect;
  /** What scrolls it: out of sight there, it is not drawn. */
  readonly scroller: Element | null;
  readonly most: number;
  readonly pile: SnowPile;
  readonly cap: SnowCap;
  lying: Lying[];
  age: number;
}

function scrollerOf(el: Element): Element | null {
  for (let up = el.parentElement; up && up !== document.body; up = up.parentElement)
    if (/auto|scroll/.test(getComputedStyle(up).overflowY)) return up;
  return null;
}

const mostOf = (el: Element): number =>
  Number(el.getAttribute('data-ledge') || el.closest('[data-ledges]')?.getAttribute('data-ledges')) || 0;

const byWidth = (width: number): number => (width > 330 ? 36 : width > 240 ? 22 : 16);

export class Ledges {
  readonly #air: Air;
  readonly #restsFrom: number;
  readonly #shields: boolean;
  readonly #known = new Map<Element, Ledge>();
  #sinceGrown = 0;
  #sinceLooked = LOOK_EVERY;

  /** Pieces nearer than `restsFrom` come to rest; `shields` = the others end there too, so nothing falls over the text below. */
  constructor(air: Air, restsFrom: number, shields: boolean) {
    this.#air = air;
    this.#restsFrom = restsFrom;
    this.#shields = shields;
  }

  /** The ledges as they are now; one that left the page is forgotten with its snow. */
  measure(seconds: number): void {
    this.#sinceLooked += seconds;
    if (this.#sinceLooked >= LOOK_EVERY) this.#look();
    this.#sinceGrown += seconds;
    const grow = this.#air.rest === 'piles' && this.#sinceGrown > GROW_EVERY ? this.#sinceGrown : 0;
    if (grow) this.#sinceGrown = 0;
    for (const [el, ledge] of this.#known) {
      ledge.box = el.getBoundingClientRect(); // one that has just left the page has no width: nothing is drawn or caught there
      ledge.age += seconds;
      if (grow) ledge.pile.grow(grow);
    }
    for (const { box, pile, most } of this.#known.values()) pile.fit(box.width, Math.min(most || byWidth(box.width), this.#room(box)));
  }

  #look(): void {
    this.#sinceLooked = 0;
    const found = new Set(document.querySelectorAll(WHERE));
    for (const el of this.#known.keys()) if (!found.has(el)) this.#known.delete(el);
    for (const el of found) {
      if (this.#known.has(el)) continue;
      const box = el.getBoundingClientRect();
      this.#known.set(el, {
        ...{ box, scroller: scrollerOf(el), most: mostOf(el) },
        ...{ pile: new SnowPile(), cap: new SnowCap(), lying: [], age: 0 },
      });
    }
  }

  /** How high snow may lie before it covers what stands right above (the keys of a phone). */
  #room(box: DOMRect): number {
    let above = 0;
    for (const { box: b } of this.#known.values())
      if (b.bottom <= box.top && b.left < box.right && b.right > box.left && b.bottom > above) above = b.bottom;
    return Math.max(3, box.top - above + 2);
  }

  /** In front of the text of a key or a card: nothing is drawn there. */
  covers(x: number, y: number): boolean {
    for (const { box } of this.#known.values()) if (x > box.left && x < box.right && y > box.top && y < box.bottom) return true;
    return false;
  }

  /** Where the page lets somebody sit: towards the right end of the first such ledge. */
  perch(): Spot | null {
    const box = [...this.#known].find(([el, { box }]) => el.hasAttribute('data-perch') && box.width)?.[1].box;
    return box ? { x: box.left + box.width * 0.82, y: box.top + 1 } : null;
  }

  /** A piece moved from `before` to where it is: `true` = a ledge took it. */
  catches(p: Piece, before: number): boolean {
    const { rest } = this.#air;
    if (rest === 'never' || p.depth < this.#restsFrom) return false;
    for (const { box, pile, lying } of this.#known.values()) {
      if (p.x < box.left - 4 || p.x > box.right + 4 || p.y < box.top - 34 || p.y > box.bottom) continue;
      const x = p.x - box.left;
      const top = box.top - (rest === 'piles' ? pile.at(x) : 0);
      if (p.y < top) continue;
      if (before > top + 6) {
        if (this.#shields) return true; // blown in from the side: nothing falls over the text
        continue;
      }
      if (rest === 'piles') pile.land(x, p.size);
      else if (x > 8 && x < box.width - 8 && lying.length < box.width / 46 && p.size > 6)
        lying.push({ piece: { ...p, turn: (Math.random() - 0.5) * 1.2 + Math.PI / 2 }, x, age: 0 });
      return true;
    }
    return false;
  }

  /** The pointer went by at (x, y) with this speed: what it throws up. */
  sweep(x: number, y: number, speedX: number): Array<Spot & { readonly piece: Piece | null }> {
    const thrown: Array<Spot & { readonly piece: Piece | null }> = [];
    for (const ledge of this.#known.values()) {
      const { box, pile } = ledge;
      if (x < box.left - 10 || x > box.right + 10 || y < box.top - 40 || y > box.top + 10) continue;
      if (this.#air.rest === 'piles') {
        const gone = pile.brush(x - box.left, BRUSH + Math.min(14, Math.abs(speedX) / 60));
        for (let n = Math.min(9, Math.floor(gone / 5)); n > 0; n--)
          thrown.push({ x: x + (Math.random() - 0.5) * BRUSH * 1.6, y: box.top - 4 - Math.random() * 8, piece: null });
      } else {
        for (const l of ledge.lying.filter((one) => Math.abs(box.left + one.x - x) < BRUSH * 1.5))
          thrown.push({ x: box.left + l.x, y: box.top - 6, piece: l.piece });
        ledge.lying = ledge.lying.filter((one) => Math.abs(box.left + one.x - x) >= BRUSH * 1.5);
      }
    }
    return thrown;
  }

  /** `shown` 0..1: a scenery comes and goes. */
  draw(pen: CanvasRenderingContext2D, scale: number, dark: boolean, shown: number, seconds: number): void {
    const { rest, sprite } = this.#air;
    if (rest === 'never') return;
    for (const ledge of this.#known.values()) {
      const { box, pile, cap } = ledge;
      if (!box.width || box.bottom < 0 || box.top > window.innerHeight + 40 || this.#scrolledAway(ledge)) continue;
      if (rest === 'piles') cap.draw(pen, pile, box, scale, dark, shown * Math.min(1, ledge.age / APPEAR_SECONDS));
      ledge.lying = ledge.lying.filter((l) => (l.age += seconds) < LIE_SECONDS);
      for (const { piece, x, age } of ledge.lying)
        drawPiece(
          pen,
          sprite,
          { ...piece, x: box.left + x, y: box.top - piece.size * 0.16, alpha: shown * Math.min(1, (LIE_SECONDS - age) / FADE_SECONDS) },
          { lying: true },
        );
    }
  }

  #scrolledAway({ box, scroller }: Ledge): boolean {
    const frame = scroller?.getBoundingClientRect();
    return Boolean(frame && (box.top < frame.top - 1 || box.top > frame.bottom));
  }
}
