import type { History } from "../history/history.js";
import type { Complexity } from "../metrics/complexity.js";
import { isTestPath } from "../modules/test-path.js";
import type { HeatWindow } from "./classify-heat.js";
import { hotFiles } from "./hot-files.js";

export const heatWindow = (
  files: ReadonlyArray<{
    readonly path: string;
    readonly complexity: Complexity;
  }>,
  history: Pick<History, "files">,
  active: boolean,
): HeatWindow => ({
  active,
  touched: new Set(history.files.keys()),
  hot: active
    ? hotFiles(
        files.flatMap(({ path, complexity }) => {
          const revisions = history.files.get(path)?.revisions ?? 0;
          return revisions > 0 && !isTestPath(path)
            ? [{ path, revisions, complexity }]
            : [];
        }),
      )
    : new Set(),
});
