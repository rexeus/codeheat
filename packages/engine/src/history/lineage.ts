import type { Commit } from "./parse-log.js";

type Lines = { readonly added: number; readonly deleted: number };

const addLines = (total: Lines | undefined, more: Lines): Lines => ({
  added: (total?.added ?? 0) + more.added,
  deleted: (total?.deleted ?? 0) + more.deleted,
});

type Birth = {
  readonly blob: string | undefined;
  readonly ofDeadFile: boolean;
};

export type Lineage = {
  readonly renamedTo: Map<string, string>;
  readonly created: Map<string, Birth>;
  readonly deadNames: Set<string>;
};

export const newLineage = (): Lineage => ({
  renamedTo: new Map(),
  created: new Map(),
  deadNames: new Set(),
});

type Change = Commit["changes"][number];

export type Touch = {
  readonly lines: ReadonlyMap<number, Lines>;
  readonly size: number;
  readonly previousLives: Uint32Array;
  readonly analyzed: ReadonlyArray<Change>;
};

type Life = {
  readonly isPreviousLife: boolean;
  readonly gives: ReadonlyArray<readonly [string, Birth]>;
  readonly takes: ReadonlyArray<string>;
  readonly frees: ReadonlyArray<string>;
};

const EMPTY_BLOBS: ReadonlySet<string> = new Set([
  "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391",
  "473a0f4c3be8a93681a267e3b1e9a7dcda1185436fe141f7749120a303721813",
]);

const fateOf = (change: Change, lineage: Lineage) => {
  const newer =
    change.removed === true ? lineage.created.get(change.path) : undefined;
  const isDead = lineage.deadNames.has(change.path);
  if (newer === undefined) {
    return { dies: false, isPreviousLife: isDead };
  }
  const restores =
    newer.blob !== undefined &&
    newer.blob === change.blob &&
    !EMPTY_BLOBS.has(newer.blob);
  const dies = !restores || newer.ofDeadFile;
  return { dies, isPreviousLife: dies || isDead };
};

const lifeOf = (change: Change, lineage: Lineage): Life => {
  const { dies, isPreviousLife } = fateOf(change, lineage);
  const { renamedFrom } = change;
  const birth: Birth = {
    blob: change.created === true ? change.blob : undefined,
    ofDeadFile: isPreviousLife,
  };
  const born = change.created === true || renamedFrom !== undefined;
  const frees =
    renamedFrom !== undefined &&
    !isPreviousLife &&
    lineage.deadNames.has(renamedFrom);
  return {
    isPreviousLife,
    gives: born ? [[change.path, birth]] : [],
    takes: [
      ...(dies ? [change.path] : []),
      ...(isPreviousLife && renamedFrom !== undefined ? [renamedFrom] : []),
    ],
    frees: frees ? [renamedFrom] : [],
  };
};

export const touchUniverse = (
  commit: Commit,
  lineage: Lineage,
  fileIds: ReadonlyMap<string, number>,
): Touch => {
  const lines = new Map<number, Lines>();
  const touched = new Set<number>();
  const analyzed: Array<Change> = [];
  const lives: Array<Life> = [];
  for (const change of commit.changes) {
    const path = lineage.renamedTo.get(change.path) ?? change.path;
    const life = lifeOf(change, lineage);
    lives.push(life);
    if (change.renamedFrom !== undefined) {
      lineage.renamedTo.set(change.renamedFrom, path);
    }
    const id = fileIds.get(path);
    if (id !== undefined) {
      touched.add(id);
      analyzed.push(change);
      if (!life.isPreviousLife) {
        lines.set(id, addLines(lines.get(id), change));
      }
    }
  }
  for (const { frees, gives, takes } of lives) {
    for (const name of frees) {
      lineage.deadNames.delete(name);
    }
    for (const [name, birth] of gives) {
      lineage.deadNames.delete(name);
      lineage.created.set(name, birth);
    }
    for (const name of takes) {
      lineage.created.delete(name);
      lineage.deadNames.add(name);
    }
  }
  const previousLives = Uint32Array.from(
    [...touched].filter((id) => !lines.has(id)),
  );
  return { lines, size: touched.size, previousLives, analyzed };
};
