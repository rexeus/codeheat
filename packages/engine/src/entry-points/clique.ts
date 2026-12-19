import type { Clique } from "../report/clique.js";
import type { Territory } from "../report/territory.js";
import { evidenceOf } from "./candidate.js";
import type { Candidate } from "./candidate.js";
import type { EntryLimits } from "./limits.js";
import { CLIQUE_VERDICT, cliqueMove } from "./moves.js";

const FULL_EVIDENCE_CHANGES = 10;

const SAME_UNIT_OVERLAP = 0.5;

const overlap = (
  candidate: ReadonlyArray<string>,
  kept: ReadonlyArray<string>,
): number =>
  candidate.filter((id) => kept.includes(id)).length / candidate.length;

export const cliqueHeat = (
  clique: Clique,
  byId: ReadonlyMap<string, Territory>,
  codeHeat: ReadonlyMap<string, number>,
) => ({
  members: clique.modules.flatMap((id) => byId.get(id) ?? []),
  heatShare: clique.modules.reduce(
    (sum, id) => sum + (byId.get(id)?.heatShare ?? 0),
    0,
  ),
  codeHeatShare: clique.modules.reduce(
    (sum, id) => sum + (codeHeat.get(id) ?? 0),
    0,
  ),
});

const scored = (
  cliques: ReadonlyArray<Clique>,
  byId: ReadonlyMap<string, Territory>,
  codeHeat: ReadonlyMap<string, number>,
  minHeatShare: number,
): ReadonlyArray<Candidate> =>
  cliques.flatMap((clique): Array<Candidate> => {
    const { members, heatShare, codeHeatShare } = cliqueHeat(
      clique,
      byId,
      codeHeat,
    );
    if (
      members.length !== clique.modules.length ||
      codeHeatShare < minHeatShare
    ) {
      return [];
    }
    return [
      {
        kind: "clique",
        score:
          codeHeatShare *
          clique.weakestShare *
          Math.min(1, clique.sharedCommits / FULL_EVIDENCE_CHANGES),
        territories: clique.modules,
        files: [],
        evidence: evidenceOf({
          territories: members.length,
          codeHeatShare,
          heatShare,
          weakestShare: clique.weakestShare,
          sharedChanges: clique.sharedCommits,
        }),
        verdict: CLIQUE_VERDICT,
        designMove: cliqueMove(members.map(({ path }) => path)),
      },
    ];
  });

export const cliqueEntries = (
  cliques: ReadonlyArray<Clique>,
  byId: ReadonlyMap<string, Territory>,
  codeHeat: ReadonlyMap<string, number>,
  limits: EntryLimits,
): ReadonlyArray<Candidate> => {
  const kept: Array<Candidate> = [];
  for (const candidate of scored(
    cliques,
    byId,
    codeHeat,
    limits.minEntryHeatShare,
  ).toSorted((a, b) => b.score - a.score)) {
    if (
      kept.every(
        ({ territories }) =>
          overlap(candidate.territories, territories) < SAME_UNIT_OVERLAP,
      )
    ) {
      kept.push(candidate);
    }
  }
  return kept;
};
