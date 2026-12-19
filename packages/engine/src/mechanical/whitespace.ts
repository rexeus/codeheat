import { Effect, Stream } from "effect";

import type { GitError } from "../git/git-errors.js";
import type { Git } from "../git/git.js";
import { streamCommits } from "../history/commit-stream.js";

export const readWhitespaceOnly = (
  shas: ReadonlyArray<string>,
): Effect.Effect<ReadonlySet<string>, GitError, Git> =>
  Effect.gen(function* () {
    const found = new Set<string>();
    if (shas.length === 0) {
      return found;
    }
    yield* streamCommits(
      ["--no-walk=unsorted", "--stdin", "-w"],
      `${shas.join("\n")}\n`,
    ).pipe(
      Stream.runForEach((commit) =>
        Effect.sync(() => {
          if (commit.changes.length === 0) {
            found.add(commit.sha);
          }
        }),
      ),
    );
    return found;
  });
