import type { Clique } from "../report/clique.js";
import { crossingsBetween } from "../territory-fit/crossing-pairs.js";
import type { AreaCrossings } from "../territory-fit/crossing-pairs.js";
import { evidenceOf, findingOf } from "./candidate.js";
import type { Candidate } from "./candidate.js";
import type { Judged } from "./judged-territories.js";
import { boundaryPairMove, boundaryPairVerdict } from "./moves.js";

type Partner = NonNullable<Judged["fit"]["partner"]>;

export type Leak = {
  readonly territory: Judged;
  readonly partner: Partner;
  readonly candidate: Candidate;
};

const weightedMean = (
  items: ReadonlyArray<readonly [value: number, weight: number]>,
): number => {
  const weight = items.reduce((sum, [, each]) => sum + each, 0);
  return weight === 0
    ? 0
    : items.reduce((sum, [value, each]) => sum + value * each, 0) / weight;
};

export type PairContext = {
  readonly pathOf: ReadonlyMap<string, string>;
  readonly crossings: AreaCrossings;
  readonly cliques: ReadonlyArray<Clique>;
};

const localChanges = ({ fit, changes }: Judged): number =>
  Math.round((fit.containment ?? 0) * changes);

const togetherEvidence = (
  [a, b]: readonly [Judged, Judged],
  sharedChanges: number,
  { crossings, cliques }: Pick<PairContext, "crossings" | "cliques">,
): Readonly<Record<string, number>> => {
  const changes = a.changes + b.changes - sharedChanges;
  const between = crossingsBetween(crossings, a.id, b.id);
  const fixed = [a, b].flatMap(({ fit, changes: weight }) =>
    fit.fixDensity === null ? [] : ([[fit.fixDensity.share, weight]] as const),
  );
  return evidenceOf({
    codeHeatShare: a.codeHeatShare + b.codeHeatShare,
    heatShare: a.heatShare + b.heatShare,
    containment:
      changes === 0 ? 0 : (localChanges(a) + localChanges(b)) / changes,
    changes,
    sharedChanges,
    chronicShare: weightedMean([
      [a.fit.chronicShare, a.codeHeatShare],
      [b.fit.chronicShare, b.codeHeatShare],
    ]),
    fixShare: fixed.length === 0 ? undefined : weightedMean(fixed),
    distantPairs: a.fit.distantPairs + b.fit.distantPairs - between.pairs,
    hiddenPairs: a.fit.hiddenPairs + b.fit.hiddenPairs - between.hidden,
    cliques: cliques.filter(({ modules }) =>
      modules.some((id) => id === a.id || id === b.id),
    ).length,
    partnerShare: changes === 0 ? 0 : sharedChanges / changes,
  });
};

const isEroding = ({ fit }: Judged): boolean =>
  fit.erosion?.verdict === "eroding";

export const boundaryBetween = (
  x: Leak,
  y: Leak,
  context: PairContext,
): Candidate => {
  const { pathOf } = context;
  const [first, second] =
    y.candidate.score > x.candidate.score ? [y, x] : [x, y];
  const [a, b] = [first.territory, second.territory] as const;
  const pathA = pathOf.get(a.id) ?? a.id;
  const pathB = pathOf.get(b.id) ?? b.id;
  return {
    kind: "boundary",
    score: first.candidate.score + second.candidate.score,
    territories: [a.id, b.id],
    files: [],
    evidence: togetherEvidence([a, b], first.partner.sharedChanges, context),
    verdict: boundaryPairVerdict(pathA, pathB, isEroding(a) || isEroding(b)),
    designMove: boundaryPairMove(pathA, pathB),
    parts: [findingOf(first.candidate), findingOf(second.candidate)],
  };
};
