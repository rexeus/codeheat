import { Effect } from "effect";

import { groupChanges } from "../changes/group.js";
import type { GroupedBy } from "../changes/group.js";
import type { LogicalChange } from "../changes/logical-change.js";
import type { GitError } from "../git/git-errors.js";
import type { Git } from "../git/git.js";
import { readEvidence } from "../mechanical/evidence.js";
import { countKinds } from "../mechanical/kinds.js";
import type { MechanicalCounts, MechanicalKind } from "../mechanical/kinds.js";
import type { SliceRange } from "../series/slice-ranges.js";
import { classifierFor } from "./classifier.js";
import { scanCommits } from "./scan.js";
import type { Entry } from "./scan.js";
import { sliceSeries } from "./slices.js";

type FileHistory = {
  readonly revisions: number;
  readonly changes: number;
  readonly linesAdded: number;
  readonly linesDeleted: number;
};

type HistoryCommit = {
  readonly mechanical?: MechanicalKind | undefined;
};

export type History = {
  readonly paths: ReadonlyArray<string>;
  readonly commits: ReadonlyArray<HistoryCommit>;
  readonly changes: ReadonlyArray<LogicalChange>;
  readonly logicalChanges: {
    readonly by: GroupedBy;
    readonly count: number;
    readonly largest: number;
  };
  readonly files: ReadonlyMap<string, FileHistory>;
  readonly mechanical: MechanicalCounts;
};

export type HistoryOptions = {
  readonly since: string;
  readonly until: string;
  readonly skipCommits: ReadonlySet<string>;
  readonly universe: ReadonlySet<string>;
};

export const realCommitCount = ({ commits }: History): number =>
  commits.filter(({ mechanical }) => mechanical === undefined).length;

const addActivity = (
  fileHistories: Map<number, FileHistory>,
  { files, added, deleted }: Entry,
): void => {
  for (const [index, id] of files.entries()) {
    const before = fileHistories.get(id);
    fileHistories.set(id, {
      revisions: (before?.revisions ?? 0) + 1,
      changes: 0,
      linesAdded: (before?.linesAdded ?? 0) + (added[index] ?? 0),
      linesDeleted: (before?.linesDeleted ?? 0) + (deleted[index] ?? 0),
    });
  }
};

const countChanges = (
  fileHistories: Map<number, FileHistory>,
  changes: ReadonlyArray<LogicalChange>,
): void => {
  for (const { files } of changes) {
    for (const id of files) {
      const before = fileHistories.get(id);
      if (before !== undefined) {
        fileHistories.set(id, { ...before, changes: before.changes + 1 });
      }
    }
  }
};

const buildHistory = (
  paths: ReadonlyArray<string>,
  entries: ReadonlyArray<Entry>,
  kinds: ReadonlyMap<string, MechanicalKind>,
  merges: ReadonlyMap<string, string>,
): History => {
  const commits: Array<HistoryCommit> = [];
  const real: Array<Entry> = [];
  const fileHistories = new Map<number, FileHistory>();
  for (const entry of entries) {
    const mechanical = kinds.get(entry.signals.sha);
    commits.push({ mechanical });
    if (mechanical === undefined) {
      real.push(entry);
      addActivity(fileHistories, entry);
    }
  }
  const { changes, by, largest } = groupChanges(
    real.map(({ signals, subject, files, previousLives, size }) => ({
      sha: signals.sha,
      time: signals.time,
      subject,
      files,
      previousLives,
      size,
    })),
    merges,
  );
  countChanges(fileHistories, changes);
  const files = new Map<string, FileHistory>();
  for (const [id, path] of paths.entries()) {
    const fileHistory = fileHistories.get(id);
    if (fileHistory !== undefined) {
      files.set(path, fileHistory);
    }
  }
  return {
    paths,
    commits,
    changes,
    logicalChanges: { by, count: changes.length, largest },
    files,
    mechanical: countKinds(kinds.values()),
  };
};

const seconds = (iso: string): number => Math.floor(Date.parse(iso) / 1000);

const indexPaths = (options: HistoryOptions) => {
  const paths = [...options.universe];
  return { paths, fileIds: new Map(paths.map((path, id) => [path, id])) };
};

export type SeriesSlice = {
  readonly range: SliceRange;
  readonly history: History;
};

export type HistoryParts = {
  readonly windowsSince: string;
  readonly currentFrom: number;
  readonly previousFrom: number | null;
  readonly seriesSince: string;
};

export const readHistories = (
  options: HistoryOptions,
  parts: HistoryParts,
): Effect.Effect<
  {
    readonly current: History;
    readonly previous: History | null;
    readonly series: ReadonlyArray<SeriesSlice>;
  },
  GitError,
  Git
> =>
  Effect.gen(function* () {
    const { paths, fileIds } = indexPaths(options);
    const scanned = yield* scanCommits({ ...options, fileIds });
    const evidence = yield* readEvidence(scanned.map(({ signals }) => signals));
    const within = (from: number, until: number) =>
      scanned.filter(
        ({ signals }) => signals.time >= from && signals.time < until,
      );
    const windows = within(
      seconds(parts.windowsSince),
      Number.POSITIVE_INFINITY,
    );
    const forWindows = yield* classifierFor(
      evidence,
      windows,
      parts.windowsSince,
    );
    const build = (
      window: ReadonlyArray<Entry>,
      { kindsOf, merges } = forWindows,
      kinds = kindsOf(window),
    ) => buildHistory(paths, window, kinds, merges);
    const series = sliceSeries(scanned, parts.seriesSince, options.until);
    const sameSpan =
      series.slices.length === 0 ||
      Date.parse(parts.seriesSince) === Date.parse(parts.windowsSince);
    const forSeries = sameSpan
      ? forWindows
      : yield* classifierFor(evidence, series.entries, parts.seriesSince);
    const seriesKinds = forSeries.kindsOf(series.entries);
    return {
      current: build(within(parts.currentFrom, Number.POSITIVE_INFINITY)),
      previous:
        parts.previousFrom === null
          ? null
          : build(within(parts.previousFrom, parts.currentFrom)),
      series: series.slices.map(({ range, entries: slice }) => ({
        range,
        history: build(slice, forSeries, seriesKinds),
      })),
    };
  });
