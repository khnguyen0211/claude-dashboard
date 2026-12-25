// What a companion of the weather is (plan 13): it draws itself, step by step. Made by company.ts.
import type { Sky } from '../weather/falling.ts';

export interface Spot {
  readonly x: number;
  readonly y: number;
}

export interface Company {
  /** One step and its drawing. `perch` = where the page lets one sit (data-perch); 0 seconds = nothing moves. */
  draw(pen: CanvasRenderingContext2D, sky: Sky, perch: Spot | null, pointer: Spot | null, seconds: number): void;
}
