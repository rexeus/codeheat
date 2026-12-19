import type { TrendLine } from "../report/erosion.js";
import { fitLine } from "./trend-line.js";
import type { WindowValue } from "./trend-line.js";

export const MIN_EROSION_SHIFT = 0.1;

export const MIN_EROSION_SIGMAS = 2;

const SE_ALLOWANCE = 1.15;

const SHARE_FLOOR = 0.05;

export type WindowShare = WindowValue & { readonly changes: number };

const standardErrorOfShift = (points: ReadonlyArray<WindowShare>): number => {
  const changes = points.reduce((sum, point) => sum + point.changes, 0);
  const pooled =
    points.reduce((sum, point) => sum + point.value * point.changes, 0) /
    changes;
  const share = Math.min(1 - SHARE_FLOOR, Math.max(SHARE_FLOOR, pooled));
  const variance = share * (1 - share);
  const meanIndex =
    points.reduce((sum, point) => sum + point.index * point.changes, 0) /
    changes;
  const spread = points.reduce(
    (sum, point) =>
      sum + (point.changes / variance) * (point.index - meanIndex) ** 2,
    0,
  );
  const first = points[0]?.index ?? 0;
  const last = points.at(-1)?.index ?? 0;
  return (SE_ALLOWANCE * (last - first)) / Math.sqrt(spread);
};

export const MIN_VERDICT_WINDOWS = 5;

const judgeShift = (
  points: ReadonlyArray<WindowShare>,
  line: TrendLine,
): "eroding" | "improving" | "holding" => {
  const needed = Math.max(
    MIN_EROSION_SHIFT,
    MIN_EROSION_SIGMAS * standardErrorOfShift(points),
  );
  const shift = line.to - line.from;
  if (shift <= -needed) {
    return "eroding";
  }
  return shift >= needed ? "improving" : "holding";
};

export const judgeRobustShift = (
  points: ReadonlyArray<WindowShare>,
  line: TrendLine,
): "eroding" | "improving" | "holding" => {
  const verdict = judgeShift(points, line);
  if (verdict === "holding" || points.length < MIN_VERDICT_WINDOWS) {
    return "holding";
  }
  const inner = points.slice(1, -1);
  const innerLine = fitLine(inner);
  return innerLine !== null && judgeShift(inner, innerLine) === verdict
    ? verdict
    : "holding";
};
