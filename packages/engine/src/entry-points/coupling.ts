import { isJudgeablePair } from "../distant/distant-couplings.js";
import type { Coupling } from "../report/report.js";
import { evidenceOf } from "./candidate.js";
import type { Candidate } from "./candidate.js";
import type { FileHeat } from "./file-heat.js";
import type { EntryLimits } from "./limits.js";
import { COUPLING_VERDICT, couplingMove } from "./moves.js";

export const couplingEntries = (
  couplings: ReadonlyArray<Coupling>,
  places: {
    readonly areaOfFile: ReadonlyMap<string, string>;
    readonly territoryOf: ReadonlyMap<string, string>;
  },
  heat: FileHeat,
  limits: EntryLimits,
): ReadonlyArray<Candidate> => {
  const best = new Map<string, Candidate>();
  for (const coupling of couplings) {
    const first = places.areaOfFile.get(coupling.a);
    const second = places.areaOfFile.get(coupling.b);
    if (
      first === undefined ||
      second === undefined ||
      first === second ||
      coupling.imports !== "none" ||
      coupling.sharedCommits < limits.minEntryCouplingChanges ||
      !isJudgeablePair(coupling)
    ) {
      continue;
    }
    const heatShare = heat.share([coupling.a, coupling.b]);
    const candidate: Candidate = {
      kind: "coupling",
      score: heatShare * coupling.degree,
      territories: [
        ...new Set(
          [coupling.a, coupling.b].flatMap(
            (file) => places.territoryOf.get(file) ?? [],
          ),
        ),
      ].toSorted(),
      files: [coupling.a, coupling.b],
      evidence: evidenceOf({
        heatShare,
        sharedChanges: coupling.sharedCommits,
        degree: coupling.degree,
        distance: coupling.distance,
      }),
      verdict: COUPLING_VERDICT,
      designMove: couplingMove(coupling.a, coupling.b),
    };
    const key = [first, second].toSorted().join("\n");
    const known = best.get(key);
    if (known === undefined || candidate.score > known.score) {
      best.set(key, candidate);
    }
  }
  return [...best.values()];
};
