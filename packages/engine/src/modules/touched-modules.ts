import { countedChanges } from "../coupling/coupling.js";
import type { History } from "../history/history.js";
import type { ModuleRef } from "./detect.js";

export type ModuleHomes = {
  readonly modules: ReadonlyMap<string, ModuleRef>;
  readonly contracts: ReadonlyMap<string, ModuleRef>;
};

export const touchedModules = (
  { changes, paths }: Pick<History, "changes" | "paths">,
  { modules, contracts }: ModuleHomes,
): ReadonlyArray<ReadonlySet<string>> => {
  const moduleOfId = paths.map(
    (path) => (modules.get(path) ?? contracts.get(path))?.path ?? ".",
  );
  return countedChanges(changes).map(
    (change) =>
      new Set(Array.from(change.files, (id) => moduleOfId[id] ?? ".")),
  );
};
