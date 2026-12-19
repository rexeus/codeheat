import type { CopyFamily } from "../report/copy-family.js";
import { evidenceOf } from "./candidate.js";
import type { Candidate } from "./candidate.js";
import type { FileHeat } from "./file-heat.js";
import type { EntryLimits } from "./limits.js";
import { COPIES_MOVE, COPIES_VERDICT } from "./moves.js";

export const copiesEntries = (
  families: ReadonlyArray<CopyFamily>,
  territoryOf: ReadonlyMap<string, string>,
  heat: FileHeat,
  limits: EntryLimits,
): ReadonlyArray<Candidate> =>
  families.flatMap((family): Array<Candidate> => {
    if (family.testOnly || family.changesToAll < limits.minEntryChanges) {
      return [];
    }
    const heatShare = heat.share(family.files);
    return [
      {
        kind: "copies",
        score: heatShare * (family.changesToAll / family.sharedChanges),
        territories: [
          ...new Set(
            family.files.flatMap((file) => territoryOf.get(file) ?? []),
          ),
        ].toSorted(),
        files: family.files,
        evidence: evidenceOf({
          heatShare,
          files: family.files.length,
          sharedChanges: family.sharedChanges,
          changesToAll: family.changesToAll,
          similarity: family.similarity.min,
        }),
        verdict: COPIES_VERDICT,
        designMove: COPIES_MOVE,
      },
    ];
  });
