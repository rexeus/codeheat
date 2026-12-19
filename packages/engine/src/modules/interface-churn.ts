import { countedChanges } from "../coupling/coupling.js";
import type { History } from "../history/history.js";
import type { Module } from "../report/module.js";
import { roundReported } from "../report/precision.js";
import type { ModuleRef } from "./detect.js";
import { isTestPath } from "./test-path.js";

export const MIN_LEAKAGE = 0.5;
export const MIN_IMPLEMENTATION_COMMITS = 5;

export type InterfaceChurn = Pick<
  Module,
  "entryPoints" | "interfaceCommits" | "implementationCommits" | "leakage"
>;

export const NO_INTERFACE: InterfaceChurn = {
  entryPoints: [],
  interfaceCommits: 0,
  implementationCommits: 0,
  leakage: null,
};

export type InterfaceMeasure = {
  readonly byModule: ReadonlyMap<string, InterfaceChurn>;
  readonly leakedEntryPoints: ReadonlySet<string>;
};

type Tally = {
  interfaceCommits: number;
  implementationCommits: number;
  leakedCommits: number;
};

type Touched = {
  readonly entries: Map<string, Array<string>>;
  readonly implementations: Set<string>;
};

const touchedBy = (
  commit: Uint32Array,
  paths: ReadonlyArray<string>,
  refs: ReadonlyMap<string, ModuleRef>,
  entryFiles: ReadonlySet<string>,
): Touched => {
  const touched: Touched = { entries: new Map(), implementations: new Set() };
  for (const id of commit) {
    const file = paths[id] ?? "";
    const module = refs.get(file)?.path ?? ".";
    if (entryFiles.has(file)) {
      touched.entries.set(module, [
        ...(touched.entries.get(module) ?? []),
        file,
      ]);
    } else if (!isTestPath(file)) {
      touched.implementations.add(module);
    }
  }
  return touched;
};

const toChurn = (
  entryPoints: ReadonlyArray<string>,
  tally: Tally,
): InterfaceChurn => ({
  entryPoints,
  interfaceCommits: tally.interfaceCommits,
  implementationCommits: tally.implementationCommits,
  leakage:
    entryPoints.length === 0 || tally.implementationCommits === 0
      ? null
      : roundReported(tally.leakedCommits / tally.implementationCommits),
});

const countCommit = (
  { entries, implementations }: Touched,
  tallies: ReadonlyMap<string, Tally>,
  leakedEntryPoints: Set<string>,
): void => {
  for (const module of entries.keys()) {
    const tally = tallies.get(module);
    if (tally !== undefined) {
      tally.interfaceCommits += 1;
    }
  }
  for (const module of implementations) {
    const tally = tallies.get(module);
    const leaked = entries.get(module) ?? [];
    if (tally !== undefined) {
      tally.implementationCommits += 1;
      tally.leakedCommits += Number(leaked.length > 0);
      for (const file of leaked) {
        leakedEntryPoints.add(file);
      }
    }
  }
};

export const measureInterfaces = (
  { changes, paths }: Pick<History, "changes" | "paths">,
  refs: ReadonlyMap<string, ModuleRef>,
  entryPoints: ReadonlyMap<string, ReadonlyArray<string>>,
): InterfaceMeasure => {
  const entryFiles = new Set([...entryPoints.values()].flat());
  const tallies = new Map<string, Tally>(
    [...entryPoints.keys()].map((module) => [
      module,
      { interfaceCommits: 0, implementationCommits: 0, leakedCommits: 0 },
    ]),
  );
  const leakedEntryPoints = new Set<string>();
  for (const change of countedChanges(changes)) {
    countCommit(
      touchedBy(change.files, paths, refs, entryFiles),
      tallies,
      leakedEntryPoints,
    );
  }
  return {
    byModule: new Map(
      [...tallies].map(([module, tally]) => [
        module,
        toChurn(entryPoints.get(module) ?? [], tally),
      ]),
    ),
    leakedEntryPoints,
  };
};

export const isLeakyInterface = (
  { leakage, implementationCommits }: InterfaceChurn,
  testOnly: boolean,
): boolean =>
  !testOnly &&
  leakage !== null &&
  leakage >= MIN_LEAKAGE &&
  implementationCommits >= MIN_IMPLEMENTATION_COMMITS;

export const leakingEntryPoints = (
  modules: ReadonlyArray<Module>,
  leakedEntryPoints: ReadonlySet<string>,
): ReadonlyMap<string, number> =>
  new Map(
    modules.flatMap(({ entryPoints, leakage, leakyInterface }) =>
      leakyInterface && leakage !== null
        ? entryPoints
            .filter((file) => leakedEntryPoints.has(file))
            .map((file): [string, number] => [file, leakage])
        : [],
    ),
  );
