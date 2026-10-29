// The few templates whose MARKUP differs between the UIs (plan 08 §2.2; everything else is the same markup styled by
// each UI's stylesheets). A part lists one implementation per UI: adding a UI fails to compile until every part has one.
// The UI is fixed for the life of the page (choosing another reloads it), so the pick happens once.
import { currentUi } from './appearance.ts';
import type { UiTheme } from './appearance-modes.ts';

export const byUi = <T>(parts: { readonly [U in UiTheme]: T }): T => parts[currentUi()];
