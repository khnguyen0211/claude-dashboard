// ```widget:<name>``` blocks in a handbook page -> interactive components, loaded on demand (each is a
// separate chunk of the bundle). A new widget = one entry here.
import type { MountWidget } from './widget-types.ts';

export type { MountedWidget, MountWidget } from './widget-types.ts';

export const WIDGETS: Readonly<Record<string, () => Promise<MountWidget>>> = {
  'claude-setup-map': () => import('./setup-map/setup-map-widget.ts').then((m) => m.mountSetupMap),
  'claude-mechanisms': () => import('./mechanisms/mechanisms-widget.ts').then((m) => m.mountMechanisms),
};
