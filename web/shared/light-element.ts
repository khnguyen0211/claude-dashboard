// Bases of the page components: Lit rendering into the element itself (light DOM, no shadow root), so
// the page stylesheet, the ids and the UI tests' selectors work exactly as before, and the host takes
// no box of its own (display: contents): the layout is the one of the markup it renders.
// Lit escapes every interpolated value; never use unsafeHTML with data from the API.
import { LitElement } from 'lit';

export class LightElement extends LitElement {
  protected override createRenderRoot(): HTMLElement {
    return this;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.style.display = 'contents';
  }
}

/**
 * A component wired by the page after the element exists (`init(deps)`): the markup holds the tag,
 * the page's main module creates the dependencies and hands them over. Renders nothing before that.
 */
export abstract class WiredElement<D> extends LightElement {
  #deps: D | null = null;

  protected get deps(): D {
    if (!this.#deps) throw new Error(`${this.tagName.toLowerCase()} used before init()`);
    return this.#deps;
  }

  protected get wired(): boolean {
    return this.#deps !== null;
  }

  init(deps: D): this {
    this.#deps = deps;
    this.wire(deps);
    this.requestUpdate();
    return this;
  }

  /** Hook for controllers that need the dependencies (e.g. a StoreController). */
  protected wire(_deps: D): void {}
}
