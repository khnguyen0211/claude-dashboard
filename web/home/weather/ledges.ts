// The upper edges of the page that catch what falls (plan 13): the unlock key, the page keys, the cards. Snow piles up on them; petals
// and leaves lie there a while. The pointer sweeps them off.
import { drawPiece } from './sprites.ts';
import type { Piece } from './falling.ts';
import { SnowCap } from './snow-cap.ts';
import { SnowPile } from './snow-pile.ts';
import type { Kind } from './weather-kinds.ts';

const WHERE = '.hello-key, .enter .app, .berth';
const GROW_EVERY = 0.9;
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
  readonly pile: SnowPile;
  readonly cap: SnowCap;
  lying: Lying[];
  age: number;
}

export class Ledges {
  readonly #known = new Map<Element, Ledge>();
  #sinceGrown = 0;

  /** The ledges as they are now; one that left the page is forgotten with its snow. */
  measure(seconds: number, grows: boolean): void {
    const found = new Set(document.querySelectorAll(WHERE));
    for (const el of this.#known.keys()) if (!found.has(el)) this.#known.delete(el);
    this.#sinceGrown += seconds;
    const grow = grows && this.#sinceGrown > GROW_EVERY ? this.#sinceGrown : 0;
    if (grow) this.#sinceGrown = 0;
    for (const el of found) {
      const ledge = this.#known.get(el) ?? { box: el.getBoundingClientRect(), pile: new SnowPile(), cap: new SnowCap(), lying: [], age: 0 };
      this.#known.set(el, ledge);
      ledge.box = el.getBoundingClientRect();
      ledge.age += seconds;
      if (grow) ledge.pile.grow(grow);
    }
    for (const { box, pile } of this.#known.values())
      pile.fit(box.width, Math.min(box.width > 330 ? 36 : box.width > 240 ? 22 : 16, this.#room(box)));
  }

  /** How high snow may lie before it covers what stands right above (the keys of a phone). */
  #room(box: DOMRect): number {
    const above = [...this.#known.values()].filter((l) => l.box.bottom <= box.top && l.box.left < box.right && l.box.right > box.left);
    return Math.max(3, box.top - Math.max(-100, ...above.map((l) => l.box.bottom)) + 2);
  }

  /** In front of the text of a key or a card: nothing is drawn there. */
  covers(x: number, y: number): boolean {
    return [...this.#known.values()].some(({ box }) => x > box.left && x < box.right && y > box.top && y < box.bottom);
  }

  /** On the first key or card, towards its right end: where a gull likes to stand. */
  perch(): { readonly x: number; readonly y: number } | null {
    const [first] = this.#known.values();
    return first && first.box.width ? { x: first.box.left + first.box.width * 0.82, y: first.box.top + 1 } : null;
  }

  /** A piece moved from `before` to where it is: `true` = a ledge took it. */
  catches(p: Piece, before: number, kind: Kind): boolean {
    for (const { box, pile, lying } of this.#known.values()) {
      if (p.x < box.left - 4 || p.x > box.right + 4 || p.y < box.top - 34 || p.y > box.bottom) continue;
      const x = p.x - box.left;
      const top = box.top - (kind === 'snow' ? pile.at(x) : 0);
      if (p.y < top) continue;
      if (before > top + 6) return true; // blown in from the side: nothing falls over the text
      if (kind === 'snow') pile.land(x, p.size);
      else if (x > 8 && x < box.width - 8 && lying.length < box.width / 46 && p.size > 6)
        lying.push({ piece: { ...p, turn: (Math.random() - 0.5) * 1.2 + Math.PI / 2 }, x, age: 0 });
      return true;
    }
    return false;
  }

  /** The pointer went by at (x, y) with this speed: what it throws up. */
  sweep(x: number, y: number, speedX: number, kind: Kind): Array<{ readonly x: number; readonly y: number; readonly piece: Piece | null }> {
    const thrown: Array<{ x: number; y: number; piece: Piece | null }> = [];
    for (const ledge of this.#known.values()) {
      const { box, pile } = ledge;
      if (x < box.left - 10 || x > box.right + 10 || y < box.top - 40 || y > box.top + 10) continue;
      if (kind === 'snow') {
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

  draw(pen: CanvasRenderingContext2D, kind: Kind, scale: number, dark: boolean, seconds: number): void {
    for (const ledge of this.#known.values()) {
      const { box, pile, cap } = ledge;
      if (box.bottom < 0 || box.top > window.innerHeight + 40) continue;
      if (kind === 'snow') cap.draw(pen, pile, box, scale, dark, Math.min(1, ledge.age / APPEAR_SECONDS));
      ledge.lying = ledge.lying.filter((l) => (l.age += seconds) < LIE_SECONDS);
      for (const { piece, x, age } of ledge.lying)
        drawPiece(
          pen,
          kind,
          { ...piece, x: box.left + x, y: box.top - piece.size * 0.16, alpha: Math.min(1, (LIE_SECONDS - age) / FADE_SECONDS) },
          true,
        );
    }
  }
}
