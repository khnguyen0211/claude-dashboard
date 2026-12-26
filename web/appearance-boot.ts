// Loaded first in <head> of every page as a classic script (public/dist/appearance-boot.js, plan 08): turns the colour
// mode the server wrote on <html> into data-theme before anything is painted, so a dark page never flashes light.
import { restoreMenu } from './manage/menu-fold.ts';
import { dressPage } from './scenery/colours/dress-page.ts';
import { bootAppearance } from './shared/appearance.ts';

bootAppearance();
dressPage(); // the colours of the season or the festival
restoreMenu(); // "Lighthouse": a folded menu never opens for a moment on every page
