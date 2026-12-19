import { Order } from "effect";

import { countedChanges } from "../coupling/coupling.js";
import type { History } from "../history/history.js";
import type { UbiquitousFile } from "../report/contract-file.js";
import { roundReported } from "../report/precision.js";

export const UBIQUITOUS_SHARE = 0.3;
export const UBIQUITOUS_MIN_COMMITS = 10;

export const findUbiquitous = (
  history: Pick<History, "changes" | "paths">,
  contracts: ReadonlySet<string>,
): ReadonlyArray<UbiquitousFile> => {
  const counted = countedChanges(history.changes);
  const commitsOf = new Map<string, number>();
  for (const commit of counted) {
    for (const id of commit.files) {
      const path = history.paths[id] ?? "";
      if (contracts.has(path)) {
        commitsOf.set(path, (commitsOf.get(path) ?? 0) + 1);
      }
    }
  }
  return [...commitsOf]
    .filter(
      ([, commits]) =>
        commits >= UBIQUITOUS_MIN_COMMITS &&
        commits > UBIQUITOUS_SHARE * counted.length,
    )
    .map(([path, commits]) => ({
      path,
      commits,
      share: roundReported(commits / counted.length),
    }))
    .toSorted((a, b) => b.commits - a.commits || Order.String(a.path, b.path));
};
