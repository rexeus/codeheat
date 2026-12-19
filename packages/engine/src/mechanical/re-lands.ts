import { Effect } from "effect";

import type { GitError } from "../git/git-errors.js";
import { Git } from "../git/git.js";
import type { Duplicate } from "./duplicates.js";

const NOT_AN_ANCESTOR = 1;

const isAncestor = (
  older: string,
  newer: string,
): Effect.Effect<boolean, GitError, Git> =>
  Effect.gen(function* () {
    const git = yield* Git;
    return yield* git.text(["merge-base", "--is-ancestor", older, newer]).pipe(
      Effect.as(true),
      Effect.catchTag("GitCommandFailed", (failure) =>
        failure.exitCode === NOT_AN_ANCESTOR
          ? Effect.succeed(false)
          : Effect.fail(failure),
      ),
    );
  });

export const readReLands = (
  duplicates: ReadonlyArray<Duplicate>,
): Effect.Effect<ReadonlySet<string>, GitError, Git> =>
  Effect.gen(function* () {
    const reLands = new Set<string>();
    for (const { older, copy } of duplicates) {
      for (const candidate of older.toReversed()) {
        if (yield* isAncestor(candidate.sha, copy.sha)) {
          reLands.add(copy.sha);
          break;
        }
      }
    }
    return reLands;
  });
