import { Effect } from "effect";
import type { FileSystem, Path } from "effect";

import { countedChanges } from "../coupling/coupling.js";
import type { GitError } from "../git/git-errors.js";
import type { Git } from "../git/git.js";
import type { History } from "../history/history.js";
import type { FileStats } from "../report/report.js";
import type { Territories } from "../report/territory.js";
import { buildTerritories } from "../territories/build-territories.js";
import { describeTerritories } from "../territories/describe-territories.js";
import { listTrackedBlobs } from "../universe/tracked-files.js";

export type MeasuredTerritories = {
  readonly territories: Territories;
  readonly files: ReadonlyArray<FileStats>;
};

export const measureTerritories = (options: {
  readonly root: string;
  readonly scope: string;
  readonly packages: ReadonlySet<string>;
  readonly files: ReadonlyArray<FileStats>;
  readonly history: History;
  readonly minChanges: number;
}): Effect.Effect<
  MeasuredTerritories,
  GitError,
  Git | FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const { history, files } = options;
    const tree = buildTerritories({
      files,
      packages: options.packages,
      minChanges: options.minChanges,
      changes: countedChanges(history.changes).map((change) =>
        Array.from(change.files, (id) => history.paths[id] ?? ""),
      ),
    });
    const tracked = yield* listTrackedBlobs(options.scope);
    const territories = yield* describeTerritories(
      options.root,
      tree,
      files,
      tracked,
    );
    return {
      territories,
      files: files.map((file) =>
        Object.assign({}, file, {
          territory: tree.territoryOf.get(file.path) ?? "",
        }),
      ),
    };
  });
