import { measureContracts } from "../contracts/stats.js";
import { findCouplings } from "../coupling/coupling.js";
import type { Couplings } from "../coupling/coupling.js";
import { realCommitCount } from "../history/history.js";
import type { History } from "../history/history.js";
import { withoutPaths } from "../history/without-paths.js";
import { rankFiles } from "../hotspots/hotspots.js";
import type { FileMeasure } from "../hotspots/hotspots.js";
import { measureModules } from "../modules/cohesion.js";
import type { ModuleRef } from "../modules/detect.js";
import {
  leakingEntryPoints,
  measureInterfaces,
} from "../modules/interface-churn.js";
import { withTrends } from "../trends/trends.js";
import type { InventoryFile } from "../universe/inventory.js";
import { thresholdsFor } from "./thresholds.js";
import type { WindowHistories } from "./windows.js";

type FileLookups = {
  readonly breadth: ReadonlyMap<string, number>;
  readonly modules: ReadonlyMap<string, ModuleRef>;
  readonly leakyInterfaces: ReadonlyMap<string, number>;
};

const measureFiles = (
  files: ReadonlyArray<InventoryFile>,
  history: History,
  { breadth, modules, leakyInterfaces }: FileLookups,
): ReadonlyArray<FileMeasure> =>
  files.map(({ path, complexity }) => {
    const activity = history.files.get(path);
    return {
      path,
      module: modules.get(path)?.path ?? ".",
      revisions: activity?.revisions ?? 0,
      changes: activity?.changes ?? 0,
      linesAdded: activity?.linesAdded ?? 0,
      linesDeleted: activity?.linesDeleted ?? 0,
      breadth: breadth.get(path) ?? 0,
      interfaceLeakage: leakyInterfaces.get(path),
      complexity,
    };
  });

export type Universe = {
  readonly files: ReadonlyArray<InventoryFile>;
  readonly modules: ReadonlyMap<string, ModuleRef>;
  readonly contracts: ReadonlyMap<string, ModuleRef>;
  readonly entryPoints: ReadonlyMap<string, ReadonlyArray<string>>;
  readonly packages: ReadonlySet<string>;
};

export const coupleHistory = (
  history: History,
  { modules, contracts }: Pick<Universe, "modules" | "contracts">,
): Couplings =>
  findCouplings(
    history.changes,
    history.paths,
    new Map(
      [...history.files].map(([file, activity]) => [file, activity.changes]),
    ),
    {
      modules: new Map([...modules, ...contracts]),
      contracts: new Set(contracts.keys()),
    },
  );

const measure = (
  { files, modules, contracts, entryPoints }: Universe,
  history: History,
  { couplingCommits, couplings, breadth }: Couplings,
) => {
  const thresholds = thresholdsFor(couplingCommits);
  const interfaces = measureInterfaces(
    withoutPaths(history, new Set(contracts.keys())),
    modules,
    entryPoints,
  );
  const measuredModules = measureModules(
    history,
    { modules, contracts },
    thresholds.minModuleCommits,
    interfaces.byModule,
  );
  return {
    commits: history.commits.length,
    realCommits: realCommitCount(history),
    mechanicalCommits: history.mechanical,
    logicalChanges: history.logicalChanges,
    couplingCommits,
    thresholds,
    files: rankFiles(
      measureFiles(files, history, {
        breadth,
        modules,
        leakyInterfaces: leakingEntryPoints(
          measuredModules,
          interfaces.leakedEntryPoints,
        ),
      }),
      couplings,
    ),
    couplings,
    contracts: measureContracts(contracts, history),
    modules: measuredModules,
  };
};

export const measureWindows = (
  universe: Universe,
  histories: WindowHistories,
  couplings: Couplings,
) => {
  const current = measure(universe, histories.current, couplings);
  if (histories.previous === null) {
    return current;
  }
  const previous = measure(
    universe,
    histories.previous,
    coupleHistory(histories.previous, universe),
  );
  return {
    ...current,
    ...withTrends(current, previous, current.thresholds.minModuleCommits),
  };
};
