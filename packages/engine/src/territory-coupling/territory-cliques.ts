import { cliqueHeat } from "../entry-points/clique.js";
import type { Clique } from "../report/clique.js";
import { roundReported } from "../report/precision.js";
import type { TerritoryClique } from "../report/territory-coupling.js";
import type { Territory } from "../report/territory.js";

export const territoryCliques = (
  cliques: ReadonlyArray<Clique>,
  byId: ReadonlyMap<string, Territory>,
  codeHeat: ReadonlyMap<string, number>,
): ReadonlyArray<TerritoryClique> =>
  cliques.map((clique) => {
    const { heatShare, codeHeatShare } = cliqueHeat(clique, byId, codeHeat);
    return {
      territories: clique.modules,
      sharedChanges: clique.sharedCommits,
      weakestShare: clique.weakestShare,
      heatShare: roundReported(Math.min(1, heatShare)),
      codeHeatShare: roundReported(Math.min(1, codeHeatShare)),
    };
  });
