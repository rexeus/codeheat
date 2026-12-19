import type { FileStats } from "../report/report.js";
import type { Territory } from "../report/territory.js";
import { chainsOf } from "./ancestry.js";

const heatOf = ({
  changes,
  loc,
  complexity,
}: Pick<FileStats, "changes" | "loc" | "complexity">): number =>
  changes * (loc + complexity.total);

export type FileHeat = {
  readonly share: (paths: Iterable<string>) => number;
  readonly weighted: (
    weights: Iterable<readonly [path: string, weight: number]>,
  ) => number;
  readonly changesOf: (path: string) => number;
};

export const fileHeatOf = (
  files: ReadonlyArray<
    Pick<FileStats, "path" | "test" | "changes" | "loc" | "complexity">
  >,
): FileHeat => {
  const heat = new Map(
    files.map((file) => [file.path, file.test ? 0 : heatOf(file)]),
  );
  const changes = new Map(files.map(({ path, changes: own }) => [path, own]));
  const total = [...heat.values()].reduce((sum, own) => sum + own, 0);
  const weighted = (
    weights: Iterable<readonly [path: string, weight: number]>,
  ): number =>
    total === 0
      ? 0
      : [...weights].reduce(
          (sum, [path, weight]) => sum + (heat.get(path) ?? 0) * weight,
          0,
        ) / total;
  return {
    share: (paths) => weighted([...new Set(paths)].map((path) => [path, 1])),
    weighted,
    changesOf: (path) => changes.get(path) ?? 0,
  };
};

export const codeHeatShares = (
  files: ReadonlyArray<
    Pick<FileStats, "territory" | "test" | "changes" | "loc" | "complexity">
  >,
  nodes: ReadonlyArray<Pick<Territory, "id" | "parent">>,
): ReadonlyMap<string, number> => {
  const chainOf = chainsOf(nodes);
  const heat = new Map<string, number>();
  let total = 0;
  for (const file of files) {
    if (file.test) {
      continue;
    }
    const own = heatOf(file);
    total += own;
    for (const id of chainOf(file.territory)) {
      heat.set(id, (heat.get(id) ?? 0) + own);
    }
  }
  return new Map(
    [...heat].map(([id, own]) => [id, total === 0 ? 0 : own / total]),
  );
};
