type PartKind = "folder" | "group" | "more" | "other" | "tests";

export type Part = {
  readonly kind: PartKind;
  readonly path: string;
  readonly cut?: string;
  readonly files: ReadonlyArray<string>;
  readonly members: ReadonlyArray<Part>;
  readonly base: string;
  readonly rest: ReadonlyArray<string>;
};

export type TreeNode = {
  readonly part: Part;
  readonly reason: string | undefined;
  readonly children: ReadonlyArray<TreeNode>;
};

export const MIN_VISIBLE_HEAT = 0.01;

export const TOO_BIG_SHARE = 0.4;

export type Evidence = {
  readonly total: number;
  readonly changeCount: number;
  readonly byFile: ReadonlyMap<string, ReadonlyArray<number>>;
  readonly changes: ReadonlyArray<ReadonlyArray<string>>;
  readonly minChanges: number;
  readonly sizeBound: number;
  readonly heat: ReadonlyMap<string, number>;
  readonly placed: ReadonlyMap<string, number>;
  readonly totalHeat: number;
};

export const heatOf = (
  evidence: Evidence,
  files: ReadonlyArray<string>,
  directories: ReadonlyArray<string>,
): number =>
  files.reduce((sum, file) => sum + (evidence.heat.get(file) ?? 0), 0) +
  directories.reduce((sum, at) => sum + (evidence.placed.get(at) ?? 0), 0);

export const directoriesOf = (part: Part): ReadonlyArray<string> => {
  if (part.members.length > 0) {
    return part.members.flatMap(({ cut }) => cut ?? []);
  }
  return part.cut === undefined ? [] : [part.cut];
};

export const changesTouching = (
  evidence: Evidence,
  files: ReadonlyArray<string>,
): ReadonlySet<number> => {
  const touching = new Set<number>();
  for (const file of files) {
    for (const index of evidence.byFile.get(file) ?? []) {
      touching.add(index);
    }
  }
  return touching;
};

export const isHotFolder = (
  evidence: Evidence,
  directory: string,
  files: ReadonlyArray<string>,
): boolean =>
  evidence.totalHeat > 0 &&
  heatOf(evidence, files, [directory]) / evidence.totalHeat >= MIN_VISIBLE_HEAT;
