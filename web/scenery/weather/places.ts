// Where on a page the weather is (plan 13). A page says which one it is (<scenery-weather place="…">); a scenery knows neither.
//   scene   the home page: in front of the picture, far pieces end on its sea; nothing falls over the text of a key or a card
//   sheet   the managed pages: behind the tables and texts, in front of the ground and the sheet; fewer, and the near ones stay on ledges
export interface Place {
  /** The falling pieces are drawn behind what the page shows. */
  readonly behind: boolean;
  /** Where the sea begins, share of the height (the camera of scene-uniforms.ts, about); 1 = there is none. */
  readonly horizon: number;
  /** Share of a scenery's usual number of pieces. */
  readonly amount: number;
  /** Only pieces this near come to rest; the others pass behind. */
  readonly restsFrom: number;
}

const PLACES: Readonly<Record<string, Place>> = {
  scene: { behind: false, horizon: 0.56, amount: 1, restsFrom: 0 },
  sheet: { behind: true, horizon: 1, amount: 0.7, restsFrom: 0.45 },
};

export const placeOf = (name: string | null): Place => PLACES[name ?? 'scene'] ?? (PLACES['scene'] as Place);
