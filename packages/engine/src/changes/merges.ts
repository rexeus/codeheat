import { Effect, Stream } from "effect";

import type { GitError } from "../git/git-errors.js";
import { Git } from "../git/git.js";
import { mergesOf } from "./attribution.js";
import type { PullRequestMerges } from "./attribution.js";
import { isSquashedPullRequest, pullRequestMergeKind } from "./keys.js";

const MERGE_RECORD = /^([0-9a-f]+)\0([\s\S]*)$/u;

const parseLine = (
  line: string,
): readonly [string, ReadonlyArray<string>, string] => {
  const [ids = "", subject = ""] = line.split("\0");
  const [commit = "", ...parents] = ids.split(" ");
  return [commit, parents, subject];
};

const readPullRequestMerges = (selection: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const git = yield* Git;
    const text = yield* git.text([
      "log",
      "--merges",
      "--format=%x01%H%x00%B",
      ...selection,
    ]);
    const merges: Array<[string, "branch" | "integration"]> = [];
    for (const record of text.split("\u0001")) {
      const match = MERGE_RECORD.exec(record);
      const kind = pullRequestMergeKind(match?.[2] ?? "");
      if (match !== null && kind !== undefined) {
        merges.push([match[1] ?? "", kind]);
      }
    }
    return new Map(merges) satisfies PullRequestMerges;
  });

export const readMerges = (range: {
  readonly since: string;
}): Effect.Effect<ReadonlyMap<string, string>, GitError, Git> =>
  Effect.gen(function* () {
    const git = yield* Git;
    const selection = [`--since=${range.since}`];
    const pullRequests = yield* readPullRequestMerges(selection);
    if (pullRequests.size === 0) {
      return new Map();
    }
    const head = (yield* git.text(["rev-parse", "HEAD"])).trim();
    const graph = new Map<string, ReadonlyArray<string>>();
    const squashed = new Set<string>();
    yield* git.stream(["log", "--format=%H %P%x00%s", ...selection]).pipe(
      Stream.splitLines,
      Stream.filter((line) => line !== ""),
      Stream.runForEach((line) =>
        Effect.sync(() => {
          const [commit, parents, subject] = parseLine(line);
          graph.set(commit, parents);
          if (parents.length < 2 && isSquashedPullRequest(subject)) {
            squashed.add(commit);
          }
        }),
      ),
    );
    return mergesOf(graph, head, pullRequests, squashed);
  });
