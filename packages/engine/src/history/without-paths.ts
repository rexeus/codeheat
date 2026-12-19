import type { History } from "./history.js";

export const withoutPaths = (
  history: History,
  paths: ReadonlySet<string>,
): History => {
  if (paths.size === 0) {
    return history;
  }
  return {
    ...history,
    changes: history.changes.map((change) => ({
      ...change,
      files: change.files.filter((id) => !paths.has(history.paths[id] ?? "")),
    })),
  };
};
