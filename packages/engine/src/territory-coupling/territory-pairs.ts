import { Order } from "effect";

import { MIN_SHARED_COMMITS } from "../coupling/coupling.js";
import type { ModuleCoChange } from "../distant/module-co-change.js";
import type { TerritoryCoupling } from "../report/territory-coupling.js";
import type { Territory } from "../report/territory.js";
import { isTerritoryKind } from "../territories/recommend.js";
import type { AreaCrossings } from "../territory-fit/crossing-pairs.js";

export const MAX_COUPLED_TERRITORIES = 24;

const hottestIds = (areas: ReadonlyArray<Territory>): ReadonlySet<string> =>
  new Set(
    areas
      .filter(({ kind }) => isTerritoryKind(kind))
      .toSorted((a, b) => b.heatShare - a.heatShare || Order.String(a.id, b.id))
      .slice(0, MAX_COUPLED_TERRITORIES)
      .map(({ id }) => id),
  );

export const territoryPairs = (
  areas: ReadonlyArray<Territory>,
  coChange: ModuleCoChange,
  crossings: AreaCrossings,
): ReadonlyArray<TerritoryCoupling> => {
  const hottest = hottestIds(areas);
  return [...coChange.shared]
    .filter(([a]) => hottest.has(a))
    .flatMap(([a, partners]) =>
      [...partners]
        .filter(
          ([b, sharedChanges]) =>
            hottest.has(b) && sharedChanges >= MIN_SHARED_COMMITS,
        )
        .map(([b, sharedChanges]) => ({
          a,
          b,
          sharedChanges,
          distantPairs: crossings.ofPair.get(a)?.get(b)?.pairs ?? 0,
          hiddenPairs: crossings.ofPair.get(a)?.get(b)?.hidden ?? 0,
        })),
    )
    .toSorted(
      (x, y) =>
        y.sharedChanges - x.sharedChanges ||
        Order.String(x.a, y.a) ||
        Order.String(x.b, y.b),
    );
};
