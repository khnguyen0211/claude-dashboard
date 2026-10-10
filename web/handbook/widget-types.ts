// What a handbook widget is: mounted into the empty <div data-widget> of a page, destroyed when the
// page changes. Kept apart from widget-registry.ts so widgets never import the registry that loads them.
import type { HandbookApi } from './handbook-api.ts';

export interface MountedWidget {
  destroy(): void;
}

export type MountWidget = (root: HTMLElement, deps: { handbook: HandbookApi }) => Promise<MountedWidget>;
