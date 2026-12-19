import type { Clique } from "../report/clique.js";
import type { CopyFamily } from "../report/copy-family.js";
import type { Coupling, FileStats } from "../report/report.js";
import type { Territories } from "../report/territory.js";
import type { UnstableInterface } from "../report/unstable-interface.js";
import { boundaryEntries } from "./boundary.js";
import type { BoundaryContext } from "./boundary.js";
import type { Candidate } from "./candidate.js";
import { cliqueEntries } from "./clique.js";
import { copiesEntries } from "./copies.js";
import { couplingEntries } from "./coupling.js";
import { codeHeatShares, fileHeatOf } from "./file-heat.js";
import { hotspotEntries } from "./hotspot.js";
import { hubEntries } from "./hub.js";
import { judgedTerritories } from "./judged-territories.js";
import type { EntryLimits } from "./limits.js";
import { realAreaOfFile } from "./recommended-areas.js";

export type EntryPointInput = {
  readonly territories: Territories;
  readonly files: ReadonlyArray<FileStats>;
  readonly cliques: ReadonlyArray<Clique>;
  readonly copyFamilies: ReadonlyArray<CopyFamily>;
  readonly couplings: ReadonlyArray<Coupling>;
  readonly unstableInterfaces: ReadonlyArray<UnstableInterface>;
  readonly minChanges: number;
  readonly crossings: BoundaryContext["crossings"];
  readonly limits: EntryLimits;
};

export const gatherCandidates = (
  input: EntryPointInput,
): ReadonlyArray<Candidate> => {
  const { territories, files, limits } = input;
  const codeHeat = codeHeatShares(files, territories.nodes);
  const judged = judgedTerritories(territories, input.minChanges, codeHeat);
  const byId = new Map(territories.nodes.map((node) => [node.id, node]));
  const pathOf = new Map(territories.nodes.map(({ id, path }) => [id, path]));
  const territoryOf = new Map(
    files.map(({ path, territory }) => [path, territory]),
  );
  const heat = fileHeatOf(files);
  const areaOfFile = realAreaOfFile(territories, territoryOf);
  return [
    ...boundaryEntries(judged, {
      pathOf,
      limits,
      crossings: input.crossings,
      cliques: input.cliques,
    }),
    ...hotspotEntries(
      judged,
      { files, nodes: territories.nodes, heat },
      limits,
    ),
    ...cliqueEntries(input.cliques, byId, codeHeat, limits),
    ...copiesEntries(input.copyFamilies, territoryOf, heat, limits),
    ...hubEntries(input.unstableInterfaces, territoryOf, heat, limits),
    ...couplingEntries(
      input.couplings,
      { areaOfFile, territoryOf },
      heat,
      limits,
    ),
  ];
};
