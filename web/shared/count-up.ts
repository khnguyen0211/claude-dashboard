// countUp(value, format): a number in a template that runs from the figure it showed to the new one
// (e.g. the dimmed 6% of the last visit -> the fresh 60%), and from 0 when it first appears, like the
// gauges' CSS counter. Frames in between are only on the way between two real figures; the last frame
// is exactly `value`. The final value at once when the OS asks for reduced motion (UI tests run so).
import { noChange } from 'lit';
import { AsyncDirective, directive } from 'lit/async-directive.js';
import type { Part } from 'lit/directive.js';
import { tweenedValue } from './number-tween.ts';

const DURATION_MS = 1200; // same as the gauge and meter transitions

type Format = (n: number) => string;

class CountUpDirective extends AsyncDirective {
  #target: number | undefined;
  #shown = 0;
  #format: Format = String;
  #frame = 0;

  render(value: number, format: Format): string {
    return format(value);
  }

  override update(_part: Part, [value, format]: Parameters<this['render']>): unknown {
    this.#format = format;
    if (value === this.#target) return noChange; // a re-render with the same figure: let the run go on
    this.#target = value;
    cancelAnimationFrame(this.#frame);
    if (this.#shown === value || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.#shown = value;
      return format(value);
    }
    const from = this.#shown;
    const start = performance.now();
    const step = (now: number): void => {
      const progress = (now - start) / DURATION_MS;
      this.#shown = tweenedValue(from, value, progress);
      this.setValue(progress >= 1 ? format(value) : format(Math.round(this.#shown)));
      if (progress < 1) this.#frame = requestAnimationFrame(step);
    };
    this.#frame = requestAnimationFrame(step);
    return format(from);
  }

  protected override disconnected(): void {
    cancelAnimationFrame(this.#frame);
    if (this.#target !== undefined) this.#shown = this.#target;
  }

  protected override reconnected(): void {
    if (this.#target !== undefined) this.setValue(this.#format(this.#target)); // never left mid-way
  }
}

export const countUp = directive(CountUpDirective);
