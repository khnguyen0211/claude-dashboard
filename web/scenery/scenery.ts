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
  /** A breath of colour in the air: at the horizon, at the top, in the sea, in the light of the sun or the moon. */
  readonly air: { readonly low: string; readonly top: string; readonly sea: string; readonly glow?: string };
  readonly amount: number;
  /** Four colours of light bulbs wound round the tower. */
  readonly lights?: readonly [string, string, string, string];
  /** How many times larger the moon is. */
  readonly moon?: number;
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
  readonly air: { readonly light: Air; readonly dark: Air };
}
