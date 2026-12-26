// First script of the landing page (plan 17), before the first paint: light or dark as this visitor chose, else the evening the page is
// drawn for; and "a script runs", without which every text simply stands there.
import { bootAppearance } from '../shared/appearance.ts';
import { keptMode } from './kept-mode.ts';

document.documentElement.classList.add('js');
document.documentElement.dataset['mode'] = keptMode() ?? 'dark';
bootAppearance();
