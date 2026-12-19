import { Order } from "effect";

import type { LogicalChange } from "../changes/logical-change.js";
import type { ModuleRef } from "../modules/detect.js";
import type { FileKind } from "../report/contract-file.js";
import { roundReported } from "../report/precision.js";
import type { Coupling } from "../report/report.js";
import { directoryDistance, isTestPair } from "./pair.js";

export const MAX_COMMIT_FILES = 50;
export const MIN_SHARED_COMMITS = 3;
export const MIN_DEGREE = 0.3;

export const countedChanges = (
  changes: ReadonlyArray<LogicalChange>,
): ReadonlyArray<LogicalChange> =>
  changes.filter((change) => change.size <= MAX_COMMIT_FILES);

const kindOf = (path: string, contracts: ReadonlySet<string>): FileKind =>
  contracts.has(path) ? "contract" : "code";

const isContractPair = ({ kinds }: Coupling): boolean =>
  kinds.a === "contract" && kinds.b === "contract";

const byStrength = (a: Coupling, b: Coupling): number =>
  Number(isContractPair(a)) - Number(isContractPair(b)) ||
  b.degree - a.degree ||
  b.sharedCommits - a.sharedCommits ||
  Order.String(a.a, b.a) ||
  Order.String(a.b, b.b);

type SharedCommits = Map<number, Map<number, number>>;

const countPairs = (commit: Uint32Array, shared: SharedCommits): void => {
  for (const low of commit) {
    for (const high of commit) {
      if (low < high) {
        const partners = shared.get(low) ?? new Map<number, number>();
        partners.set(high, (partners.get(high) ?? 0) + 1);
        shared.set(low, partners);
      }
    }
  }
};

const countSharedCommits = (
  changes: ReadonlyArray<LogicalChange>,
): SharedCommits => {
  const shared: SharedCommits = new Map();
  for (const change of changes) {
    countPairs(change.files, shared);
  }
  return shared;
};

const breadthById = (
  shared: SharedCommits,
  fileCount: number,
): ReadonlyArray<number> => {
  const breadth = Array.from({ length: fileCount }, () => 0);
  for (const [low, partners] of shared) {
    breadth[low] = (breadth[low] ?? 0) + partners.size;
    for (const high of partners.keys()) {
      breadth[high] = (breadth[high] ?? 0) + 1;
    }
  }
  return breadth;
};

export type Places = {
  readonly modules: ReadonlyMap<string, ModuleRef>;
  readonly contracts: ReadonlySet<string>;
};

export type Couplings = {
  readonly couplingCommits: number;
  readonly couplings: ReadonlyArray<Coupling>;
  readonly breadth: ReadonlyMap<string, number>;
};

export const findCouplings = (
  changes: ReadonlyArray<LogicalChange>,
  paths: ReadonlyArray<string>,
  changesPerFile: ReadonlyMap<string, number>,
  places: Places,
): Couplings => {
  const { modules, contracts } = places;
  const counted = countedChanges(changes);
  const changesById = paths.map((path) => changesPerFile.get(path) ?? 0);
  const couplings: Array<Coupling> = [];
  const shared = countSharedCommits(counted);
  for (const [low, partners] of shared) {
    for (const [high, sharedCommits] of partners) {
      const lowPath = paths[low] ?? "";
      const highPath = paths[high] ?? "";
      const [a, b] =
        Order.String(lowPath, highPath) <= 0
          ? [lowPath, highPath]
          : [highPath, lowPath];
      const meanChanges =
        ((changesById[low] ?? 0) + (changesById[high] ?? 0)) / 2;
      const degree = sharedCommits / meanChanges;
      if (sharedCommits >= MIN_SHARED_COMMITS && degree >= MIN_DEGREE) {
        couplings.push({
          a,
          b,
          sharedCommits,
          degree: roundReported(degree),
          distance: directoryDistance(a, b),
          testPair: isTestPair(a, b),
          kinds: { a: kindOf(a, contracts), b: kindOf(b, contracts) },
          crossesModule: modules.get(a)?.path !== modules.get(b)?.path,
          imports: null,
        });
      }
    }
  }
  return {
    couplingCommits: counted.length,
    couplings: couplings.toSorted(byStrength),
    breadth: new Map(
      breadthById(shared, paths.length).map((count, id) => [
        paths[id] ?? "",
        count,
      ]),
    ),
  };
};
