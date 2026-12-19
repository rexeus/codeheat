import { Order } from "effect";

import type { History } from "../history/history.js";
import type { ModuleRef } from "../modules/detect.js";
import type { ContractFile } from "../report/contract-file.js";

export const measureContracts = (
  homes: ReadonlyMap<string, ModuleRef>,
  { files }: Pick<History, "files">,
): ReadonlyArray<ContractFile> =>
  [...homes]
    .map(([path, { path: module }]) => {
      const activity = files.get(path);
      return {
        path,
        module,
        revisions: activity?.revisions ?? 0,
        changes: activity?.changes ?? 0,
        linesAdded: activity?.linesAdded ?? 0,
        linesDeleted: activity?.linesDeleted ?? 0,
      };
    })
    .toSorted(
      (a, b) => b.revisions - a.revisions || Order.String(a.path, b.path),
    );
