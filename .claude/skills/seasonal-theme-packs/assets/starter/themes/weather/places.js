// Where on a page the weather is. A page says which one it is (<scenery-weather place="…">); a scenery knows neither.
//   scene   the home page: in front of the picture, far pieces end at its horizon; nothing falls over the text of a key or a card
//   sheet   working pages: behind the tables and texts, in front of the ground and the sheet; fewer, and the near ones stay on ledges

const PLACES = {
  scene: { behind: false, horizon: 0.56, amount: 1, restsFrom: 0 },
  sheet: { behind: true, horizon: 1, amount: 0.7, restsFrom: 0.45 },
};

export const placeOf = (name) => PLACES[name ?? 'scene'] ?? PLACES['scene'];
