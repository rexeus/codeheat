import { countedChanges } from "../coupling/coupling.js";
import type { History } from "../history/history.js";

export const touchedAreas = (
  { changes, paths }: Pick<History, "changes" | "paths">,
  areaOfFile: ReadonlyMap<string, string>,
  ignored: ReadonlySet<string>,
): ReadonlyArray<ReadonlySet<string>> => {
  const areaOfId = paths.map((path) => {
    const area = areaOfFile.get(path);
    return area === undefined || ignored.has(area) ? undefined : area;
  });
  return countedChanges(changes).map((change) => {
    const touched = new Set<string>();
    for (const id of change.files) {
      const area = areaOfId[id];
      if (area !== undefined) {
        touched.add(area);
      }
    }
    return touched;
  });
};
