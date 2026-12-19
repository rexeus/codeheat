import type { FileStats } from "@codeheat/engine";

export const CHANGE_STEP_COUNT = 8;

const UNCHANGED_STEP = 4;

const UPPER_BOUNDS = [0.02, 0.1, 0.25] as const;

export const changeStep = (delta: number | null): number => {
  if (delta === null) {
    return 0;
  }
  const band = UPPER_BOUNDS.findIndex((bound) => Math.abs(delta) < bound);
  const distance = band === -1 ? UPPER_BOUNDS.length : band;
  return delta < 0 ? UNCHANGED_STEP - distance : UNCHANGED_STEP + distance;
};

export const comparableChange = (trend: FileStats["trend"]): number | null =>
  trend === null || trend.newlyActive ? null : trend.scoreDelta;

export type TileChange = {
  readonly rise: number;
  readonly drop: number;
};

export const dominantChange = ({ rise, drop }: TileChange): number =>
  Math.abs(drop) > Math.abs(rise) ? drop : rise;
