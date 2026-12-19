import { Effect, Stream } from "effect";

import type { GitError } from "../git/git-errors.js";
import type { Git } from "../git/git.js";
import { signalsOf } from "../mechanical/signals.js";
import type { CommitSignals } from "../mechanical/signals.js";
import { streamCommits } from "./commit-stream.js";
import { newLineage, touchUniverse } from "./lineage.js";
import type { Touch } from "./lineage.js";

export type ScanOptions = {
  readonly since: string;
  readonly until: string;
  readonly skipCommits: ReadonlySet<string>;
  readonly fileIds: ReadonlyMap<string, number>;
};

export type Entry = {
  readonly signals: CommitSignals;
  readonly files: Uint32Array;
  readonly added: Uint32Array;
  readonly deleted: Uint32Array;
  readonly previousLives: Uint32Array;
  readonly size: number;
  readonly subject: string;
};

const entryOf = (
  signals: CommitSignals,
  { lines, size, previousLives }: Touch,
  subject: string,
): Entry => ({
  signals,
  files: Uint32Array.from(lines.keys()),
  added: Uint32Array.from(lines.values(), (touched) => touched.added),
  deleted: Uint32Array.from(lines.values(), (touched) => touched.deleted),
  previousLives,
  size,
  subject,
});

export const scanCommits = (
  options: ScanOptions,
): Effect.Effect<ReadonlyArray<Entry>, GitError, Git> =>
  Effect.gen(function* () {
    const lineage = newLineage();
    const entries: Array<Entry> = [];
    const reverted = new Set<string>();
    yield* streamCommits([
      `--since=${options.since}`,
      `--until=${options.until}`,
    ]).pipe(
      Stream.runForEach((commit) =>
        Effect.sync(() => {
          if (options.skipCommits.has(commit.sha)) {
            return;
          }
          const touch = touchUniverse(commit, lineage, options.fileIds);
          if (commit.reverts !== undefined) {
            reverted.add(commit.reverts);
          }
          if (touch.size > 0) {
            const keep =
              commit.reverts !== undefined || reverted.has(commit.sha);
            entries.push(
              entryOf(
                signalsOf(commit, touch.analyzed, keep),
                touch,
                commit.subject,
              ),
            );
          }
        }),
      ),
    );
    return entries;
  });
