// What this round borrows from the real app, so the landing page shows the same sea, seasons and music:
// built into shared/kit/app-parts.js (a plain script, works from file://) by
//   npx esbuild mockups/landing-page-v1/shared/app-parts.entry.mjs --bundle --minify --format=iife --global-name=AppParts --outfile=mockups/landing-page-v1/shared/kit/app-parts.js
export { LIGHTHOUSE_SHADER } from '../../../web/admin/scene/lighthouse-shader.ts';
export { skyAt, linear, mix } from '../../../web/admin/scene/lighthouse-palette.ts';
export { fullLook, mixLooks, scenerySky, lookUniforms } from '../../../web/admin/scene/scenery-look.ts';
export { seaDrift } from '../../../web/admin/scene/sea-drift.ts';
export { SEASONS, FESTIVALS } from '../../../web/scenery/registry.ts';
export { drawPiece } from '../../../web/scenery/sprites/sprites.ts';
export { howMany, newPiece, step } from '../../../web/scenery/weather/falling.ts';
export { MusicPlayer } from '../../../web/scenery/music/music-player.ts';
