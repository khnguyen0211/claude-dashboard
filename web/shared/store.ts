// Observable state of a page (plan 02 §3.8): one object, replaced on every change, so components
// re-render from it instead of keeping their own copies in scattered Maps.
import type { ReactiveController, ReactiveControllerHost } from 'lit';

export class Store<S extends object> {
  #state: S;
  readonly #listeners = new Set<(state: S) => void>();

  constructor(initial: S) {
    this.#state = initial;
  }

  get state(): S {
    return this.#state;
  }

  /** Shallow-merges a patch (or what `fn` returns from the current state) and notifies listeners. */
  update(patch: Partial<S> | ((state: S) => Partial<S>)): void {
    this.#state = { ...this.#state, ...(typeof patch === 'function' ? patch(this.#state) : patch) };
    for (const listener of this.#listeners) listener(this.#state);
  }

  subscribe(listener: (state: S) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
}

/** Re-renders a Lit component whenever the store changes (while the component is on the page). */
export class StoreController<S extends object> implements ReactiveController {
  readonly #host: ReactiveControllerHost;
  readonly #store: Store<S>;
  #unsubscribe: (() => void) | null = null;

  constructor(host: ReactiveControllerHost, store: Store<S>) {
    this.#host = host;
    this.#store = store;
    host.addController(this);
  }

  get state(): S {
    return this.#store.state;
  }

  hostConnected(): void {
    this.#unsubscribe = this.#store.subscribe(() => this.#host.requestUpdate());
  }

  hostDisconnected(): void {
    this.#unsubscribe?.();
    this.#unsubscribe = null;
  }
}

/** A copy of `map` with `key` set (state holds immutable collections). */
export function withEntry<K, V>(map: ReadonlyMap<K, V>, key: K, value: V): ReadonlyMap<K, V> {
  return new Map(map).set(key, value);
}

/** A copy of `map` without `key`. */
export function withoutEntry<K, V>(map: ReadonlyMap<K, V>, key: K): ReadonlyMap<K, V> {
  const next = new Map(map);
  next.delete(key);
  return next;
}
