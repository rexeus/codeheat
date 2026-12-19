import type { CommitSignals } from "./signals.js";

export type Duplicate = {
  readonly original: CommitSignals;
  readonly copy: CommitSignals;
  readonly older: ReadonlyArray<CommitSignals>;
};

export const findDuplicates = (
  commits: ReadonlyArray<CommitSignals>,
  patchIds: ReadonlyMap<string, string>,
): ReadonlyArray<Duplicate> => {
  const oldestFirst = commits.toReversed().toSorted((a, b) => a.time - b.time);
  const seen = new Map<string, Array<CommitSignals>>();
  const duplicates: Array<Duplicate> = [];
  for (const commit of oldestFirst) {
    const id = patchIds.get(commit.sha);
    if (id === undefined) {
      continue;
    }
    const older = seen.get(id) ?? [];
    const [original] = older;
    if (original !== undefined) {
      duplicates.push({ original, copy: commit, older: [...older] });
    }
    seen.set(id, [...older, commit]);
  }
  return duplicates;
};
