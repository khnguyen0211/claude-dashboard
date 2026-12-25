// The contract of a scenery (plan 13): everything a season or a festival says about itself. A pack (packs/*.ts) is only data of this shape;
// the scene (web/admin/scene/), the weather in front of it (weather/), the key in the bar and the server know no pack by name.
// A new one = a file in packs/ + its line in registry.ts. Nothing here touches the page or its CSS.

/** How one falling piece is drawn: sprites/sprites.ts. */
export type SpriteName = 'snow' | 'petal' | 'leaf' | 'seed' | 'firefly' | 'lantern' | 'heart' | 'blossom' | 'bat';

/** Who else is about: company/company.ts. */
export type CompanyName = 'gulls' | 'gull-pair' | 'pumpkin' | 'fireworks';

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
  readonly company?: CompanyName;
}

export interface SkyTint {
  readonly low: string;
  readonly top: string;
  readonly sea: string;
  readonly glow: string;
}

/** What the island, the sky and the sea wear. */
export interface SceneLook {
  readonly leaf: string;
  readonly leaf2: string;
  readonly grass: string;
  /** Above this height the rock is grown over. */
  readonly line: number;
  /** 0..1 */
  readonly flowers: number;
  readonly snow: number;
  /** The colour of the air, the one of `page`: at the horizon, at the top, in the sea, in the light of the sun or the moon. */
  readonly air: SkyTint;
  /** How much of it, 0..1: the hour of the day always shows through. */
  readonly amount: number;
  /** The same for the dark theme: its own deep colours, white text lies on them. */
  readonly evening: SkyTint;
  /** Four colours of light bulbs wound round the tower. */
  readonly lights?: readonly [string, string, string, string];
  /** How many times larger the moon is. */
  readonly moon?: number;
}

/**
 * The page's colours, as a few named ones; the rest is worked out (colours/page-colours.ts), which keeps every text as readable as before:
 * only the hue and the strength of these count, not how light they are.
 */
export interface PageColours {
  /** The ground, the menu, lines, chosen rows: as strong as the ground may be. */
  readonly tint: string;
  /** Main keys, links, what is chosen. */
  readonly accent: string;
  /** Where you are: the sign of the page shown. */
  readonly mark: string;
  /** Bars and charts. Needed when `accent` is a red, an orange or a yellow: a calm figure must not look like a warning. */
  readonly data?: string;
  /** The key that unlocks the workspace; the lamp's gold when absent. */
  readonly lamp?: string;
}

export interface Scenery {
  /** Saved as the owner's choice and written in the address: never change it. Lower case and "-". */
  readonly id: string;
  readonly name: string;
  /** The sign in the bar: the path of a 24 x 24 line icon. */
  readonly sign: string;
  /** "Auto": is it the time for it? */
  readonly when: (date: Date) => boolean;
  readonly scene: SceneLook;
  readonly page: { readonly light: PageColours; readonly dark: PageColours };
  readonly air: { readonly light: Air; readonly dark: Air };
}
