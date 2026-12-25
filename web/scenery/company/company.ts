// Who else is about in a scenery besides what falls (plan 13): a pack names it (scenery.ts CompanyName), its class lives in this folder.
import type { CompanyName } from '../scenery.ts';
import type { Company } from './company-contract.ts';
import { Fireworks } from './fireworks.ts';
import { GullPair } from './gull-pair.ts';
import { Gulls } from './gulls.ts';
import { Pumpkin } from './pumpkin.ts';

const MAKE: Readonly<Record<CompanyName, () => Company>> = {
  gulls: () => new Gulls(),
  'gull-pair': () => new GullPair(),
  pumpkin: () => new Pumpkin(),
  fireworks: () => new Fireworks(),
};

export const makeCompany = (name: CompanyName): Company => MAKE[name]();
