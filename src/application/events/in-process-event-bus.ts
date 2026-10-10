// Synchronous in-process EventBus. A failing subscriber is reported and never breaks the use case
// that published (the event already happened) nor the other subscribers.
import type { DomainEvent, DomainEventType, EventBus, EventOf } from '../ports/event-bus.ts';

type Handler = (event: DomainEvent) => void;

export class InProcessEventBus implements EventBus {
  readonly #byType = new Map<DomainEventType, Handler[]>();
  readonly #all: Handler[] = [];
  readonly #onHandlerError: (err: unknown, event: DomainEvent) => void;

  constructor({
    onHandlerError = (err, event) => console.error(`[events] ${event.type} handler failed`, err),
  }: { onHandlerError?: (err: unknown, event: DomainEvent) => void } = {}) {
    this.#onHandlerError = onHandlerError;
  }

  subscribe<T extends DomainEventType>(type: T, handler: (event: EventOf<T>) => void): void {
    const handlers = this.#byType.get(type) ?? [];
    handlers.push(handler as Handler);
    this.#byType.set(type, handlers);
  }

  subscribeAll(handler: (event: DomainEvent) => void): void {
    this.#all.push(handler);
  }

  publish(event: DomainEvent): void {
    for (const handler of [...(this.#byType.get(event.type) ?? []), ...this.#all]) {
      try {
        handler(event);
      } catch (err) {
        this.#onHandlerError(err, event);
      }
    }
  }
}
