import type { Territories } from "../report/territory.js";
import { isTerritoryKind } from "../territories/recommend.js";
import { levelAt } from "../territory-fit/levels.js";

export const realAreaOfFile = (
  territories: Territories,
  territoryOf: ReadonlyMap<string, string>,
): ReadonlyMap<string, string> => {
  const level = levelAt(territories, territories.recommended, territoryOf);
  const real = new Set(
    level.areas.filter(({ kind }) => isTerritoryKind(kind)).map(({ id }) => id),
  );
  return new Map([...level.areaOfFile].filter(([, area]) => real.has(area)));
};
