import { boundaryBetween } from "./boundary-pair.js";
import type { Leak, PairContext } from "./boundary-pair.js";
import { evidenceOf } from "./candidate.js";
import type { Candidate } from "./candidate.js";
import { isChronic } from "./judged-territories.js";
import type { Judged } from "./judged-territories.js";
import type { EntryLimits } from "./limits.js";
import { boundaryMove, boundaryVerdict } from "./moves.js";

export type BoundaryContext = PairContext & {
  readonly limits: EntryLimits;
};

const CHRONIC_BOOST = 1.5;

const leaks = ({ fit, codeHeatShare }: Judged, limits: EntryLimits): boolean =>
  fit.partner !== null &&
  fit.containment !== null &&
  fit.containment <= limits.maxEntryContainment &&
  codeHeatShare >= limits.minEntryHeatShare;

const leakOf = (
  territory: Judged,
  pathOf: ReadonlyMap<string, string>,
  limits: EntryLimits,
): ReadonlyArray<Leak> => {
  const { fit, heatShare, codeHeatShare } = territory;
  if (!leaks(territory, limits) || fit.partner === null) {
    return [];
  }
  const containment = fit.containment ?? 1;
  return [
    {
      territory,
      partner: fit.partner,
      candidate: {
        kind: "boundary",
        score:
          codeHeatShare *
          (1 - containment) *
          (isChronic(fit, limits.minEntryChronicShare) ? CHRONIC_BOOST : 1) *
          (1 + (fit.fixDensity?.share ?? 0)),
        territories: [territory.id],
        files: [],
        evidence: evidenceOf({
          codeHeatShare,
          heatShare,
          containment,
          changes: territory.changes,
          chronicShare: fit.chronicShare,
          fixShare: fit.fixDensity?.share,
          distantPairs: fit.distantPairs,
          hiddenPairs: fit.hiddenPairs,
          cliques: fit.cliques,
          partnerShare: fit.partner.share,
        }),
        verdict: boundaryVerdict(fit.erosion?.verdict === "eroding"),
        designMove: boundaryMove(
          territory.path,
          pathOf.get(fit.partner.territory) ?? fit.partner.territory,
        ),
      },
    },
  ];
};

export const boundaryEntries = (
  judged: ReadonlyArray<Judged>,
  { pathOf, limits, crossings, cliques }: BoundaryContext,
): ReadonlyArray<Candidate> => {
  const all = judged.flatMap((territory) => leakOf(territory, pathOf, limits));
  const byId = new Map(all.map((leak) => [leak.territory.id, leak]));
  return all.flatMap((leak, index): Array<Candidate> => {
    const other = byId.get(leak.partner.territory);
    if (other?.partner.territory !== leak.territory.id) {
      return [leak.candidate];
    }
    return index < all.indexOf(other)
      ? [boundaryBetween(leak, other, { pathOf, crossings, cliques })]
      : [];
  });
};
