import { Effect, Stream } from "effect";

import type { GitError } from "../git/git-errors.js";
import { Git } from "../git/git.js";
import { LogParser } from "./parse-log.js";
import type { Commit } from "./parse-log.js";

const LOG_FORMAT_ARGS = [
  "--no-merges",
  "-M",
  "--raw",
  "--no-abbrev",
  "--numstat",
  "-z",
  "--no-show-signature",
  "--format=%x01%H%x00%ct%x00%B",
] as const;

export const streamCommits = (
  selection: ReadonlyArray<string>,
  stdin?: string,
): Stream.Stream<Commit, GitError, Git> =>
  Stream.unwrap(
    Effect.gen(function* () {
      const git = yield* Git;
      return git.stream(["log", ...LOG_FORMAT_ARGS, ...selection], stdin).pipe(
        Stream.mapAccum(
          () => new LogParser(),
          (parser, chunk) => [parser, parser.push(chunk)],
          { onHalt: (parser) => parser.end() },
        ),
      );
    }),
  );
