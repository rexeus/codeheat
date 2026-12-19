import { Effect, FileSystem, Option, Path } from "effect";

import { PathNotFound } from "../errors/path-not-found.js";

export type AnalysisTarget = {
  readonly cwd: string;
  readonly scope: string | undefined;
};

export const resolveAnalysisTarget = (
  cwd: string,
  argument: Option.Option<string>,
): Effect.Effect<
  AnalysisTarget,
  PathNotFound,
  FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    if (Option.isNone(argument)) {
      return { cwd, scope: undefined };
    }
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const scope = path.resolve(cwd, argument.value);
    const info = yield* fs
      .stat(scope)
      .pipe(Effect.mapError(() => new PathNotFound({ path: scope })));
    return {
      cwd: info.type === "Directory" ? scope : path.dirname(scope),
      scope,
    };
  });
