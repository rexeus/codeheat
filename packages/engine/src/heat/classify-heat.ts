import { MIN_TREND_WINDOWS } from "../erosion/trend-line.js";
import type { Heat } from "../report/heat.js";

export type HeatWindow = {
  readonly active: boolean;
  readonly touched: ReadonlySet<string>;
  readonly hot: ReadonlySet<string>;
};

const RECENT_WINDOWS = 2;

export const heatOf = (
  path: string,
  windows: ReadonlyArray<HeatWindow>,
): Heat | null => {
  const first = windows.findIndex(({ touched }) => touched.has(path));
  if (first === -1) {
    return null;
  }
  const recentFrom = windows.length - RECENT_WINDOWS;
  const counting = windows.flatMap((window, index) =>
    window.active && index >= first
      ? [{ index, hot: window.hot.has(path) }]
      : [],
  );
  const earlier = counting.filter(({ index }) => index < recentFrom);
  const hotEarlier = earlier.filter(({ hot }) => hot).length;
  const base = {
    hotWindows: counting.filter(({ hot }) => hot).length,
    windows: counting.length,
  };
  if (
    earlier.length >= MIN_TREND_WINDOWS &&
    hotEarlier * 2 >= earlier.length &&
    base.hotWindows * 2 >= base.windows
  ) {
    return { ...base, kind: "chronic" };
  }
  const hotNow = counting.filter(
    ({ index, hot }) => index >= recentFrom && hot,
  ).length;
  const hasEarlierWindow = windows.some(
    ({ active }, index) => active && index < recentFrom,
  );
  const wasHotBefore = hotEarlier * 2 >= Math.max(earlier.length, 1);
  return hotNow === RECENT_WINDOWS && hasEarlierWindow && !wasHotBefore
    ? { ...base, kind: "acute" }
    : null;
};
