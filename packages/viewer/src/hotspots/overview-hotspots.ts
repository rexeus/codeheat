import type { FileStats } from "@codeheat/engine";

const OVERVIEW_HOTSPOTS = 10;

export type OverviewHotspots = {
  readonly files: readonly FileStats[];
  readonly includesTests: boolean;
  readonly toggleable: boolean;
};

export const overviewHotspots = (
  hottestFirst: readonly FileStats[],
  includeTests: boolean,
): OverviewHotspots => {
  const production = hottestFirst.filter(({ test }) => !test);
  const toggleable =
    production.length > 0 && production.length < hottestFirst.length;
  const includesTests = includeTests || production.length === 0;
  return {
    files: (includesTests ? hottestFirst : production).slice(
      0,
      OVERVIEW_HOTSPOTS,
    ),
    includesTests,
    toggleable,
  };
};

export const listedHotspotPaths = (
  hottestFirst: readonly FileStats[],
): string[] => [
  ...new Set(
    [true, false].flatMap((includeTests) =>
      overviewHotspots(hottestFirst, includeTests).files.map(
        ({ path }) => path,
      ),
    ),
  ),
];
