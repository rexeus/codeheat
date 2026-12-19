import type { ChangeRadius } from "../report/change-radius.js";
import type { Module } from "../report/module.js";
import { roundReported } from "../report/precision.js";

const MEDIAN = 0.5;
const P90 = 0.9;

const nearestRank = (sorted: ReadonlyArray<number>, share: number): number =>
  sorted[Math.max(0, Math.ceil(share * sorted.length) - 1)] ?? 1;

const ascending = (a: number, b: number): number => a - b;

const radiusOf = (counts: ReadonlyArray<number>): ChangeRadius | null => {
  if (counts.length === 0) {
    return null;
  }
  const sorted = counts.toSorted(ascending);
  return {
    changes: sorted.length,
    median: nearestRank(sorted, MEDIAN),
    p90: nearestRank(sorted, P90),
    local: roundReported(
      sorted.filter((count) => count === 1).length / sorted.length,
    ),
  };
};

export const measureRadius = <Area extends Pick<Module, "path" | "testOnly">>(
  touched: ReadonlyArray<ReadonlySet<string>>,
  modules: ReadonlyArray<Area>,
): {
  readonly changeRadius: ChangeRadius | null;
  readonly modules: ReadonlyArray<Area & Pick<Module, "radius">>;
} => {
  const testOnly = new Set(
    modules.filter((module) => module.testOnly).map((module) => module.path),
  );
  const counts: Array<number> = [];
  const countsByModule = new Map<string, Array<number>>();
  for (const change of touched) {
    const measured = [...change].filter((path) => !testOnly.has(path));
    if (measured.length === 0) {
      continue;
    }
    counts.push(measured.length);
    for (const path of measured) {
      const known = countsByModule.get(path) ?? [];
      known.push(measured.length);
      countsByModule.set(path, known);
    }
  }
  return {
    changeRadius: radiusOf(counts),
    modules: modules.map((module) => {
      const own = countsByModule.get(module.path);
      return {
        ...module,
        radius:
          own === undefined
            ? null
            : nearestRank(own.toSorted(ascending), MEDIAN),
      };
    }),
  };
};
