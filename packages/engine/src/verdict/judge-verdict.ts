import type { Erosion } from "../report/erosion.js";
import { roundReported } from "../report/precision.js";
import type { Report } from "../report/report.js";
import type { Territories, Territory } from "../report/territory.js";
import type { Verdict } from "../report/verdict.js";

export const MIN_VERDICT_COVERAGE = 0.5;
export const MIN_MIXED_LEAK_SHARE = 0.2;
export const MIN_STRAINED_LEAK_SHARE = 0.5;

type VerdictLimits = Pick<
  Report["thresholds"],
  | "minModuleCommits"
  | "maxEntryContainment"
  | "minVerdictCoverage"
  | "minMixedLeakShare"
  | "minStrainedLeakShare"
>;

type Level = Verdict["level"];

const isRealTerritory = ({ kind }: Territory): boolean =>
  kind === "package" || kind === "folder" || kind === "group";

const standingOf = (
  territory: Territory,
  limits: VerdictLimits,
): "leaks" | "holds" | "unjudged" => {
  const containment = territory.fit?.containment ?? null;
  if (
    (territory.changes === 0 && territory.heatShare > 0) ||
    containment === null ||
    territory.changes < limits.minModuleCommits
  ) {
    return "unjudged";
  }
  if (containment > limits.maxEntryContainment) {
    return "holds";
  }
  return (territory.fit?.partner ?? null) === null ? "unjudged" : "leaks";
};

const recommendedOf = ({
  recommended,
  details,
  nodes,
}: Territories): ReadonlyArray<Territory> => {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const ids = details.find(({ level }) => level === recommended)?.ids ?? [];
  return ids.flatMap((id) => byId.get(id) ?? []);
};

const reportedShare = (territories: ReadonlyArray<Territory>): number =>
  roundReported(
    Math.min(
      1,
      territories.reduce((sum, { heatShare }) => sum + heatShare, 0),
    ),
  );

const baseLevel = (leakShare: number, limits: VerdictLimits): Level => {
  if (leakShare < limits.minMixedLeakShare) {
    return "holds";
  }
  return leakShare < limits.minStrainedLeakShare ? "mixed" : "strained";
};

const WORSE: Record<Level, Level> = {
  holds: "mixed",
  mixed: "strained",
  strained: "strained",
  unknown: "unknown",
};

const reasonOf = (
  territories: Territories,
  realCommits: number,
): Verdict["reason"] => {
  if (territories.nodes.length === 0) {
    return "no-territories";
  }
  return realCommits === 0 ? "quiet-window" : "too-little-evidence";
};

export const judgeVerdict = (input: {
  readonly territories: Territories;
  readonly erosion: Erosion | null;
  readonly realCommits: number;
  readonly limits: VerdictLimits;
}): Verdict => {
  const { territories, limits } = input;
  const judged = recommendedOf(territories)
    .filter((territory) => isRealTerritory(territory))
    .flatMap((territory) => {
      const standing = standingOf(territory, limits);
      return standing === "unjudged" ? [] : [{ territory, standing }];
    })
    .toSorted(
      (one, other) => other.territory.heatShare - one.territory.heatShare,
    );
  const leaking = judged.filter(({ standing }) => standing === "leaks");
  const leakShare = reportedShare(leaking.map(({ territory }) => territory));
  const coverage = reportedShare(judged.map(({ territory }) => territory));
  const eroding = input.erosion?.verdict === "eroding";
  const base =
    judged.length > 0 && coverage >= limits.minVerdictCoverage
      ? baseLevel(leakShare, limits)
      : "unknown";
  const level = eroding ? WORSE[base] : base;
  return {
    level,
    reason:
      level === "unknown" ? reasonOf(territories, input.realCommits) : null,
    leakShare,
    coverage,
    judged: judged.map(({ territory }) => territory.id),
    leaking: leaking.map(({ territory }) => territory.id),
    eroding,
  };
};
