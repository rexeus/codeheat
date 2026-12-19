import type { Commit } from "../history/parse-log.js";
import { isIndentationSignificant } from "../universe/languages.js";
import { hashText } from "./hash.js";

export type FileChange = {
  readonly from: string;
  readonly to: string;
  readonly blobs: { readonly old: string; readonly new: string } | undefined;
  readonly typeChanged: boolean;
};

export type CommitSignals = {
  readonly sha: string;
  readonly time: number;
  readonly moveOnly: boolean;
  readonly reverts: string | undefined;
  readonly touchedPaths: ReadonlySet<string>;
  readonly fileChanges: ReadonlyArray<FileChange> | undefined;
  readonly shape: number;
  readonly mirror: number;
  readonly maybeWhitespace: boolean;
  readonly fingerprint: number;
};

type Change = Commit["changes"][number];

const NO_PATHS: ReadonlySet<string> = new Set();

const keyOf = (from: string, path: string, added: number, deleted: number) =>
  `${from}\0${path}\0${added}\0${deleted}`;

const hashAll = (keys: ReadonlyArray<string>): number =>
  hashText(keys.toSorted().join("\n"));

const fingerprintOf = (changes: ReadonlyArray<Change>): number =>
  hashAll(
    changes.map(({ path, renamedFrom, added, deleted }) =>
      keyOf(renamedFrom ?? "", path, added, deleted),
    ),
  );

const mirrorOf = (changes: ReadonlyArray<Change>): number =>
  hashAll(
    changes.map(({ path, renamedFrom, added, deleted }) =>
      keyOf(
        renamedFrom === undefined ? "" : path,
        renamedFrom ?? path,
        deleted,
        added,
      ),
    ),
  );

const mightBeWhitespace = (changes: Commit["changes"]): boolean =>
  changes.some(({ added, deleted }) => added + deleted > 0) &&
  changes.every(
    ({ added, deleted, created, removed, path, renamedFrom }) =>
      created === undefined &&
      removed === undefined &&
      added === deleted &&
      !isIndentationSignificant(path) &&
      !isIndentationSignificant(renamedFrom ?? path),
  );

const fileChangeOf = ({
  path,
  renamedFrom,
  blobs,
  typeChanged,
}: Change): FileChange => ({
  from: renamedFrom ?? path,
  to: path,
  blobs,
  typeChanged: typeChanged === true,
});

export const signalsOf = (
  commit: Commit,
  analyzed: ReadonlyArray<Change>,
  keepFileChanges: boolean,
): CommitSignals => ({
  sha: commit.sha,
  time: commit.time,
  moveOnly: commit.moveOnly,
  reverts: commit.reverts,
  touchedPaths:
    commit.reverts === undefined
      ? NO_PATHS
      : new Set(
          analyzed.flatMap(({ path, renamedFrom }) =>
            renamedFrom === undefined ? [path] : [path, renamedFrom],
          ),
        ),
  fileChanges: keepFileChanges
    ? analyzed.map((change) => fileChangeOf(change))
    : undefined,
  shape: fingerprintOf(analyzed),
  mirror: mirrorOf(analyzed),
  maybeWhitespace: mightBeWhitespace(commit.changes),
  fingerprint: fingerprintOf(commit.changes),
});
