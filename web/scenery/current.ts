// The scenery on this page now: <html data-scenery> holds the owner's choice (written by the server, src/interfaces/http/appearance-html.ts).
// Whoever shows it watches that attribute; no page reloads for another scenery.
import { applySceneryChoice } from '../shared/appearance.ts';
import { AUTO, isSceneryChoice, sceneryOf, type SceneryChoice } from './registry.ts';
import type { Scenery } from './scenery.ts';

export const SCENERY_ATTRIBUTE = 'data-scenery';

export function currentSceneryChoice(): SceneryChoice {
  const choice = document.documentElement.dataset['scenery'];
  return isSceneryChoice(choice) ? choice : AUTO;
}

let known: { readonly key: string; readonly scenery: Scenery | null } | null = null;

/** Asked at every frame: worked out again only for another choice or another day. */
export function currentScenery(): Scenery | null {
  const [choice, now] = [currentSceneryChoice(), new Date()];
  const key = `${choice} ${now.toDateString()}`;
  if (known?.key !== key) known = { key, scenery: sceneryOf(choice, now) };
  return known.scenery;
}

export const applyScenery = applySceneryChoice;
