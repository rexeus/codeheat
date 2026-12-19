import type { Erosion } from "../report/erosion.js";
import type { SeriesWindow } from "../report/series.js";
import { judgeRobustShift } from "./shift-gate.js";
import type { WindowShare } from "./shift-gate.js";
import { fitLine } from "./trend-line.js";
import type { WindowValue } from "./trend-line.js";

const valuesOf = (
  windows: ReadonlyArray<SeriesWindow>,
  measure: (window: SeriesWindow) => number | undefined,
): ReadonlyArray<WindowValue> =>
  windows.flatMap((window, index) => {
    const value = window.active ? measure(window) : undefined;
    return value === undefined ? [] : [{ index, value }];
  });

const localShares = (
  windows: ReadonlyArray<SeriesWindow>,
): ReadonlyArray<WindowShare> =>
  windows.flatMap(({ active, changeRadius }, index) =>
    active && changeRadius !== null
      ? [{ index, value: changeRadius.local, changes: changeRadius.changes }]
      : [],
  );

const inactiveSince = (windows: ReadonlyArray<SeriesWindow>): string | null => {
  const lastActive = windows.findLastIndex(({ active }) => active);
  return windows[lastActive + 1]?.since ?? null;
};

export const judgeErosion = (
  windows: ReadonlyArray<SeriesWindow>,
): Erosion | null => {
  if (windows.length === 0) {
    return null;
  }
  const shares = localShares(windows);
  const line = fitLine(shares);
  const base = {
    windows: shares.length,
    inactiveSince: inactiveSince(windows),
    locality: line,
    propagationCost: fitLine(
      valuesOf(windows, (window) => window.propagationCost?.cost),
    ),
  };
  return {
    ...base,
    verdict: line === null ? "unknown" : judgeRobustShift(shares, line),
  };
};
