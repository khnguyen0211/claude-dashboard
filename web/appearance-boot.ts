// Loaded first in <head> of every page as a classic script (public/dist/appearance-boot.js, plan 08): turns the colour
// mode the server wrote on <html> into data-theme before anything is painted, so a dark page never flashes light.
import { restoreMenu } from './admin/menu-fold.ts';
import { bootAppearance } from './shared/appearance.ts';

bootAppearance();
restoreMenu(); // "Hải đăng": a folded menu never opens for a moment on every page
