import { Order } from "effect";

import { groupByPath, partnersOf } from "../coupling/partners.js";
import type { Complexity } from "../metrics/complexity.js";
import { isTestPath } from "../modules/test-path.js";
import { roundReported } from "../report/precision.js";
import type { Coupling, FileStats } from "../report/report.js";
import { describeFile, isHubCandidate } from "./reasons.js";

export type FileMeasure = {
  readonly path: string;
  readonly module: string;
  readonly revisions: number;
  readonly changes: number;
  readonly linesAdded: number;
  readonly linesDeleted: number;
  readonly complexity: Complexity;
  readonly breadth: number;
  readonly interfaceLeakage?: number | undefined;
};

const logNormalizer =
  (max: number) =>
  (value: number): number =>
    max === 0 ? 0 : Math.log1p(value) / Math.log1p(max);

const maximum = (values: ReadonlyArray<number>): number =>
  values.reduce((largest, value) => Math.max(largest, value), 0);

const weightedLines = (complexity: Complexity): number =>
  complexity.loc + complexity.total;

const competitionRanks = (
  values: ReadonlyArray<number>,
): ReadonlyMap<number, number> => {
  const ranks = new Map<number, number>();
  for (const [index, value] of values.toSorted((a, b) => b - a).entries()) {
    if (!ranks.has(value)) {
      ranks.set(value, index + 1);
    }
  }
  return ranks;
};

const hubRanking = (measures: ReadonlyArray<FileMeasure>) => {
  const candidates = measures.filter((m) => isHubCandidate(m.path, m.changes));
  const ranks = competitionRanks(candidates.map((m) => m.breadth));
  return {
    candidates: candidates.length,
    rankOf: ({ path, changes, breadth }: FileMeasure): number | undefined =>
      isHubCandidate(path, changes) ? ranks.get(breadth) : undefined,
  };
};

type Scored = Pick<FileMeasure, "revisions" | "complexity">;

const scorer = (measures: ReadonlyArray<Scored>) => {
  const normalizeRevisions = logNormalizer(
    maximum(measures.map((m) => m.revisions)),
  );
  const normalizeWeight = logNormalizer(
    maximum(measures.map((m) => weightedLines(m.complexity))),
  );
  return (measure: Scored): number =>
    normalizeRevisions(measure.revisions) *
    normalizeWeight(weightedLines(measure.complexity));
};

export const scoreFiles = (
  measures: ReadonlyArray<Scored>,
): ReadonlyArray<number> => {
  const scoreOf = scorer(measures);
  return measures.map((measure) => scoreOf(measure));
};

export const rankFiles = (
  measures: ReadonlyArray<FileMeasure>,
  couplings: ReadonlyArray<Coupling>,
): ReadonlyArray<FileStats> => {
  const revisionRanks = competitionRanks(measures.map((m) => m.revisions));
  const complexityRanks = competitionRanks(
    measures.map((m) => m.complexity.total),
  );
  const hubs = hubRanking(measures);
  const scoreOf = scorer(measures);
  const coupled = groupByPath(couplings);

  return measures
    .map((measure) => ({ measure, score: scoreOf(measure) }))
    .toSorted(
      (a, b) =>
        b.score - a.score || Order.String(a.measure.path, b.measure.path),
    )
    .map(({ measure, score }, index): FileStats => {
      const { path, revisions, complexity, breadth } = measure;
      return {
        path,
        test: isTestPath(path),
        module: measure.module,
        territory: "",
        rank: index + 1,
        score: roundReported(score),
        revisions,
        changes: measure.changes,
        linesAdded: measure.linesAdded,
        linesDeleted: measure.linesDeleted,
        loc: complexity.loc,
        breadth,
        complexity: {
          total: complexity.total,
          mean: roundReported(complexity.mean),
          max: complexity.max,
        },
        reasons: describeFile({
          revisions,
          revisionRank: revisionRanks.get(revisions) ?? measures.length,
          complexity: complexity.total,
          complexityRank:
            complexityRanks.get(complexity.total) ?? measures.length,
          of: measures.length,
          partners: partnersOf(path, measure.changes, coupled.get(path) ?? []),
          breadth,
          breadthRank: hubs.rankOf(measure),
          candidates: hubs.candidates,
          interfaceLeakage: measure.interfaceLeakage,
        }),
        trend: null,
        heat: null,
      };
    });
};
