import { findUbiquitous } from "../contracts/ubiquitous.js";
import type { History } from "../history/history.js";
import { withoutPaths } from "../history/without-paths.js";
import type { UbiquitousFile } from "../report/contract-file.js";
import type { WindowHistories } from "./windows.js";

const without = (
  history: History,
  found: ReadonlyArray<UbiquitousFile>,
): History => withoutPaths(history, new Set(found.map(({ path }) => path)));

export const setAsideUbiquitous = (
  histories: WindowHistories,
  contracts: ReadonlySet<string>,
): {
  readonly histories: WindowHistories;
  readonly ubiquitousFiles: ReadonlyArray<UbiquitousFile>;
} => {
  const ubiquitousFiles = findUbiquitous(histories.current, contracts);
  return {
    histories: {
      current: without(histories.current, ubiquitousFiles),
      previous:
        histories.previous === null
          ? null
          : without(
              histories.previous,
              findUbiquitous(histories.previous, contracts),
            ),
      series: histories.series.map(({ range, history }) => ({
        range,
        history: without(history, ubiquitousFiles),
      })),
    },
    ubiquitousFiles,
  };
};
