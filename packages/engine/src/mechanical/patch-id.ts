import { Effect } from "effect";

import type { GitError } from "../git/git-errors.js";
import { Git } from "../git/git.js";

const BATCH_SIZE = 64;

const batchesOf = (
  shas: ReadonlyArray<string>,
): ReadonlyArray<ReadonlyArray<string>> =>
  Array.from({ length: Math.ceil(shas.length / BATCH_SIZE) }, (_, index) =>
    shas.slice(index * BATCH_SIZE, (index + 1) * BATCH_SIZE),
  );

export const readPatchIds = (
  shas: ReadonlyArray<string>,
): Effect.Effect<ReadonlyMap<string, string>, GitError, Git> =>
  Effect.gen(function* () {
    const git = yield* Git;
    const ids = new Map<string, string>();
    for (const batch of batchesOf(shas)) {
      const patches = yield* git.text(
        [
          "log",
          "--no-walk=unsorted",
          "--stdin",
          "--no-merges",
          "-p",
          "-M",
          "--no-ext-diff",
          "--no-textconv",
          "--no-show-signature",
          "--format=commit %H",
        ],
        `${batch.join("\n")}\n`,
      );
      const output = yield* git.text(["patch-id", "--stable"], patches);
      for (const line of output.split("\n")) {
        const [id, sha] = line.split(" ");
        if (id !== undefined && sha !== undefined) {
          ids.set(sha, id);
        }
      }
    }
    return ids;
  });
