import type { TrendLine } from "../report/erosion.js";
import { roundReported } from "../report/precision.js";

export const MIN_TREND_WINDOWS = 3;

export type WindowValue = {
  readonly index: number;
  readonly value: number;
};

const median = (values: ReadonlyArray<number>): number => {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

const pairwiseSlopes = (
  points: ReadonlyArray<WindowValue>,
): ReadonlyArray<number> =>
  points.flatMap((from, position) =>
    points
      .slice(position + 1)
      .map((to) => (to.value - from.value) / (to.index - from.index)),
  );

export const fitLine = (
  points: ReadonlyArray<WindowValue>,
): TrendLine | null => {
  const first = points[0];
  const last = points.at(-1);
  if (first === undefined || last === undefined) {
    return null;
  }
  if (points.length < MIN_TREND_WINDOWS) {
    return null;
  }
  const slope = median(pairwiseSlopes(points));
  const intercept = median(
    points.map(({ index, value }) => value - slope * index),
  );
  return {
    from: roundReported(intercept + slope * first.index),
    to: roundReported(intercept + slope * last.index),
    slope: roundReported(slope) + 0,
  };
};
