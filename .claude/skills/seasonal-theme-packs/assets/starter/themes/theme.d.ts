// The contract of a theme pack ("scenery" in the code): everything a season or a festival says about itself, as data. The engine knows no
// pack by name. Need another channel (a scene, music, a cursor)? Add one optional field here and ONE module that listens to it.

/** How one falling piece is drawn: sprites/sprites.js. */
export type SpriteName = 'snow' | 'petal' | 'leaf' | 'seed' | 'firefly' | 'lantern' | 'heart' | 'blossom' | 'bat';

/** What the air carries. Pairs go from far away to near. */
export interface Air {
  readonly sprite: SpriteName;
  /** One for so many square pixels of the page, and never more than `most`. */
  readonly each: number;
  readonly most: number;
  /** Size, px; speed down, px/s (negative = it rises); how far it sways, px. */
  readonly size: readonly [number, number];
  readonly fall: readonly [number, number];
  readonly sway: readonly [number, number];
  /** The steady wind, px/s. */
  readonly wind: number;
  readonly colours: readonly string[];
  /** On a ledge of the page it piles up (snow), lies a while (petals), or does not come to rest. */
  readonly rest: 'piles' | 'lies' | 'never';
}

/** A few named colours; every token is worked out from them (colours/page-colours.js). Only their hue and strength count, not how light they are. */
export interface PageColours {
  /** The ground, lines, chosen rows: as strong as the ground may be. */
  readonly tint: string;
  /** Main keys, links, what is chosen. */
  readonly accent: string;
  /** Where you are. */
  readonly mark: string;
  /** Bars and charts. Needed when `accent` is a red, an orange or a yellow: a calm figure must not look like a warning. */
  readonly data?: string;
  /** One warm highlight; the design's own when absent. */
  readonly lamp?: string;
}

export interface Scenery {
  /** Saved as the person's choice: never change it. Lower case and "-". */
  readonly id: string;
  readonly name: string;
  /** The path of a 24 x 24 line icon. */
  readonly sign: string;
  /** "Auto": is it the time for it? */
  readonly when: (date: Date) => boolean;
  readonly page: { readonly light: PageColours; readonly dark: PageColours };
  readonly air: { readonly light: Air; readonly dark: Air };
}
