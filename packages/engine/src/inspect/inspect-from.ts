import { Effect, FileSystem, Path } from "effect";
import type { ChildProcessSpawner } from "effect/process";

import type { GitError } from "../git/git-errors.js";
import { repositoryRoot, repositoryScope } from "../git/repository.js";
import type { InspectResult } from "../report/inspect-result.js";
import type { Report } from "../report/report.js";
import { isGlob } from "../universe/globs.js";
import { inspect } from "./inspect.js";

type Request = { readonly original: string; readonly resolved: string };

const isAnchored = (path: Path.Path, pattern: string): boolean =>
  path.isAbsolute(pattern) ||
  pattern.startsWith("./") ||
  pattern.startsWith("../");

const resolveExact = (root: string, cwd: string, pattern: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const absolute = path.resolve(cwd, pattern);
    const exists = yield* fs
      .exists(absolute)
      .pipe(Effect.orElseSucceed(() => false));
    if (!exists && !isAnchored(path, pattern)) {
      return pattern;
    }
    return yield* repositoryScope(root, cwd, pattern).pipe(
      Effect.catchTag("NotAGitRepository", () => Effect.succeed(absolute)),
    );
  });

const originalsOf = (
  requests: ReadonlyArray<Request>,
  unmatched: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const originals: Array<string> = [];
  for (const { original, resolved } of requests) {
    if (unmatched[originals.length] === resolved) {
      originals.push(original);
    }
  }
  return originals;
};

export const inspectFrom = (options: {
  readonly cwd: string;
  readonly report: Report;
  readonly patterns: ReadonlyArray<string>;
}): Effect.Effect<
  InspectResult,
  GitError,
  ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const { report, patterns } = options;
    const root = yield* repositoryRoot(options.cwd);
    const fs = yield* FileSystem.FileSystem;
    const cwd = yield* fs
      .realPath(options.cwd)
      .pipe(Effect.orElseSucceed(() => options.cwd));
    const requests = yield* Effect.forEach(patterns, (original) =>
      Effect.map(
        isGlob(original)
          ? Effect.succeed(original)
          : resolveExact(root, cwd, original),
        (resolved): Request => ({ original, resolved }),
      ),
    );
    const result = inspect(
      report,
      requests.map((request) => request.resolved),
    );
    return { ...result, unmatched: originalsOf(requests, result.unmatched) };
  });
