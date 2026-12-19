import type { FolderCut } from "./folders.js";
import { pairKey } from "./keep-together.js";
import type { Evidence } from "./part.js";

const REST = "\0rest";

export const ownersOf = (cut: FolderCut): ReadonlyMap<string, string> =>
  new Map<string, string>([
    ...[...cut.big].flatMap(([key, files]) =>
      files.map((file): [string, string] => [file, key]),
    ),
    ...cut.rest.map((file): [string, string] => [file, REST]),
  ]);

const bump = (counts: Map<string, number>, key: string): void => {
  counts.set(key, (counts.get(key) ?? 0) + 1);
};

const countOwners = (
  owners: ReadonlyArray<string>,
  per: Map<string, number>,
  pair: Map<string, number>,
): void => {
  for (const [at, x] of owners.entries()) {
    bump(per, x);
    for (const y of owners.slice(at + 1)) {
      if (x !== REST && y !== REST) {
        bump(pair, pairKey(x, y));
      }
    }
  }
};

export const tallyParts = (
  touching: ReadonlySet<number>,
  owner: ReadonlyMap<string, string>,
  evidence: Evidence,
): {
  readonly per: ReadonlyMap<string, number>;
  readonly pair: ReadonlyMap<string, number>;
  readonly single: number;
} => {
  const per = new Map<string, number>();
  const pair = new Map<string, number>();
  let single = 0;
  for (const index of touching) {
    const owners = [
      ...new Set(
        (evidence.changes[index] ?? []).flatMap(
          (file) => owner.get(file) ?? [],
        ),
      ),
    ].toSorted();
    single += owners.length === 1 ? 1 : 0;
    countOwners(owners, per, pair);
  }
  return { per, pair, single };
};
