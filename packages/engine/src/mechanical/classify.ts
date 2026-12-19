import { findDuplicates } from "./duplicates.js";
import type { MechanicalKind } from "./kinds.js";
import type { CommitSignals } from "./signals.js";

export type Evidence = {
  readonly ignored: ReadonlySet<string>;
  readonly whitespaceOnly: ReadonlySet<string>;
  readonly patchIds: ReadonlyMap<string, string>;
  readonly confirmedReverts: ReadonlySet<string>;
  readonly reLands: ReadonlySet<string>;
};

type Kinds = Map<string, MechanicalKind>;

const pairReverts = (
  window: ReadonlyArray<CommitSignals>,
  evidence: Evidence,
  kinds: Kinds,
): void => {
  const bySha = new Map(window.map((commit) => [commit.sha, commit]));
  for (const revert of window) {
    const original =
      revert.reverts === undefined ? undefined : bySha.get(revert.reverts);
    if (
      original !== undefined &&
      evidence.confirmedReverts.has(revert.sha) &&
      !kinds.has(revert.sha) &&
      !kinds.has(original.sha)
    ) {
      kinds.set(revert.sha, "reverts");
      kinds.set(original.sha, "reverts");
    }
  }
};

const markDuplicates = (
  window: ReadonlyArray<CommitSignals>,
  { patchIds, reLands }: Evidence,
  kinds: Kinds,
): void => {
  const open = window.filter(({ sha }) => !kinds.has(sha));
  for (const { copy } of findDuplicates(open, patchIds)) {
    if (!reLands.has(copy.sha)) {
      kinds.set(copy.sha, "duplicates");
    }
  }
};

const ownKind = (
  commit: CommitSignals,
  { ignored, whitespaceOnly }: Evidence,
): MechanicalKind | undefined => {
  if (ignored.has(commit.sha)) {
    return "ignored";
  }
  if (commit.moveOnly) {
    return "renames";
  }
  return whitespaceOnly.has(commit.sha) ? "whitespace" : undefined;
};

export const classify = (
  window: ReadonlyArray<CommitSignals>,
  evidence: Evidence,
): ReadonlyMap<string, MechanicalKind> => {
  const kinds: Kinds = new Map();
  for (const commit of window) {
    const kind = ownKind(commit, evidence);
    if (kind !== undefined) {
      kinds.set(commit.sha, kind);
    }
  }
  pairReverts(window, evidence, kinds);
  markDuplicates(window, evidence, kinds);
  return kinds;
};
