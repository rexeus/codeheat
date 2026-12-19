import { Effect } from "effect";

import type { GitError } from "../git/git-errors.js";
import type { Git } from "../git/git.js";
import type { Evidence } from "./classify.js";
import { findDuplicates } from "./duplicates.js";
import { readIgnoredRevisions } from "./ignore-revisions.js";
import { readPatchIds } from "./patch-id.js";
import { readReLands } from "./re-lands.js";
import { readConfirmedReverts } from "./reverts.js";
import type { RevertCandidate } from "./reverts.js";
import type { CommitSignals } from "./signals.js";
import { readWhitespaceOnly } from "./whitespace.js";

const sharingFingerprint = (
  commits: ReadonlyArray<CommitSignals>,
): ReadonlyArray<string> => {
  const byFingerprint = new Map<number, Array<string>>();
  for (const { fingerprint, sha } of commits) {
    const group = byFingerprint.get(fingerprint) ?? [];
    group.push(sha);
    byFingerprint.set(fingerprint, group);
  }
  return [...byFingerprint.values()].filter((shas) => shas.length > 1).flat();
};

const mirroredReverts = (
  commits: ReadonlyArray<CommitSignals>,
): ReadonlyArray<RevertCandidate> => {
  const bySha = new Map(commits.map((commit) => [commit.sha, commit]));
  return commits.flatMap((revert) => {
    const original =
      revert.reverts === undefined ? undefined : bySha.get(revert.reverts);
    return original !== undefined && revert.shape === original.mirror
      ? [{ revert, original }]
      : [];
  });
};

export const readEvidence = (
  commits: ReadonlyArray<CommitSignals>,
): Effect.Effect<Evidence, GitError, Git> =>
  Effect.gen(function* () {
    const ignored = yield* readIgnoredRevisions;
    const undecided = commits.filter(
      ({ sha, moveOnly }) => !ignored.has(sha) && !moveOnly,
    );
    const whitespaceOnly = yield* readWhitespaceOnly(
      undecided
        .filter((commit) => commit.maybeWhitespace)
        .map(({ sha }) => sha),
    );
    const open = undecided.filter(({ sha }) => !whitespaceOnly.has(sha));
    const patchIds = yield* readPatchIds(sharingFingerprint(open));
    const reLands = yield* readReLands(findDuplicates(open, patchIds));
    const confirmedReverts = yield* readConfirmedReverts(mirroredReverts(open));
    return { ignored, whitespaceOnly, patchIds, reLands, confirmedReverts };
  });

export const evidenceWithin = (
  evidence: Evidence,
  commits: ReadonlyArray<CommitSignals>,
): Effect.Effect<Evidence, GitError, Git> =>
  Effect.gen(function* () {
    const open = commits.filter(
      ({ sha, moveOnly }) =>
        !evidence.ignored.has(sha) &&
        !moveOnly &&
        !evidence.whitespaceOnly.has(sha),
    );
    const reLands = yield* readReLands(findDuplicates(open, evidence.patchIds));
    return { ...evidence, reLands };
  });
