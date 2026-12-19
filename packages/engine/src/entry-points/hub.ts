import type { UnstableInterface } from "../report/unstable-interface.js";
import { evidenceOf } from "./candidate.js";
import type { Candidate } from "./candidate.js";
import type { FileHeat } from "./file-heat.js";
import type { EntryLimits } from "./limits.js";
import { HUB_VERDICT, hubMove } from "./moves.js";

export const hubEntries = (
  interfaces: ReadonlyArray<UnstableInterface>,
  territoryOf: ReadonlyMap<string, string>,
  heat: FileHeat,
  limits: EntryLimits,
): ReadonlyArray<Candidate> =>
  interfaces.flatMap((hub): Array<Candidate> => {
    if (hub.changedDependents < limits.minEntryChanges) {
      return [];
    }
    const territory = territoryOf.get(hub.path);
    const heatShare = heat.weighted([
      [hub.path, 1],
      ...hub.dependents.map(({ path, sharedCommits }): [string, number] => [
        path,
        Math.min(1, sharedCommits / Math.max(1, heat.changesOf(path))),
      ]),
    ]);
    return [
      {
        kind: "hub",
        score: heatShare * (hub.changedDependents / hub.fanIn),
        territories: territory === undefined ? [] : [territory],
        files: [hub.path],
        evidence: evidenceOf({
          heatShare,
          fanIn: hub.fanIn,
          changes: hub.changes,
          medianDependentChanges: hub.medianDependentChanges,
          changedDependents: hub.changedDependents,
        }),
        verdict: HUB_VERDICT,
        designMove: hubMove(hub.path),
      },
    ];
  });
