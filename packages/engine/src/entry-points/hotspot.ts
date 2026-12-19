import type { FileStats } from "../report/report.js";
import type { Territory } from "../report/territory.js";
import { chainsOf } from "./ancestry.js";
import { evidenceOf } from "./candidate.js";
import type { Candidate } from "./candidate.js";
import type { FileHeat } from "./file-heat.js";
import { isChronic } from "./judged-territories.js";
import type { Judged } from "./judged-territories.js";
import type { EntryLimits } from "./limits.js";
import { HOTSPOT_VERDICT, hotspotMove } from "./moves.js";

export type HotspotPlaces = {
  readonly files: ReadonlyArray<FileStats>;
  readonly nodes: ReadonlyArray<Pick<Territory, "id" | "parent">>;
  readonly heat: FileHeat;
};

const MAX_FILES = 5;

export const hotspotEntries = (
  judged: ReadonlyArray<Judged>,
  { files, nodes, heat }: HotspotPlaces,
  limits: EntryLimits,
): ReadonlyArray<Candidate> => {
  const chainOf = chainsOf(nodes);
  return judged.flatMap((territory): Array<Candidate> => {
    const { fit, codeHeatShare } = territory;
    if (
      !isChronic(fit, limits.minEntryChronicShare) ||
      codeHeatShare < limits.minEntryHeatShare
    ) {
      return [];
    }
    const hotspots = files
      .filter(
        (file) =>
          !file.test &&
          file.heat?.kind === "chronic" &&
          chainOf(file.territory).has(territory.id),
      )
      .toSorted((a, b) => b.score - a.score || a.rank - b.rank);
    const chronicHeatShare = heat.share(hotspots.map(({ path }) => path));
    return [
      {
        kind: "hotspot",
        score: chronicHeatShare * (1 + (fit.fixDensity?.share ?? 0)),
        territories: [territory.id],
        files: hotspots.slice(0, MAX_FILES).map(({ path }) => path),
        evidence: evidenceOf({
          chronicHeatShare,
          chronicShare: fit.chronicShare,
          chronicFiles: fit.chronicFiles,
          containment: fit.containment,
          fixShare: fit.fixDensity?.share,
        }),
        verdict: HOTSPOT_VERDICT,
        designMove: hotspotMove(
          hotspots.slice(0, MAX_FILES).map(({ path }) => path),
        ),
      },
    ];
  });
};
