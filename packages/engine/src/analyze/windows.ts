import { DateTime, Effect } from "effect";

import type { GitError } from "../git/git-errors.js";
import type { Git } from "../git/git.js";
import type { Head } from "../git/repository.js";
import { readHistories, realCommitCount } from "../history/history.js";
import type {
  History,
  HistoryOptions,
  SeriesSlice,
} from "../history/history.js";
import { countKinds } from "../mechanical/kinds.js";
import type { Report } from "../report/report.js";
import { SERIES_MIN_MONTHS } from "../series/slice-ranges.js";
import {
  resolveComparisonRanges,
  resolveTimeRange,
} from "./analysis-window.js";
import type {
  InvalidCompare,
  InvalidSince,
  TimeRange,
} from "./analysis-window.js";

export type Windows = {
  readonly current: TimeRange;
  readonly previous: TimeRange | null;
};

export type WindowHistories = {
  readonly current: History;
  readonly previous: History | null;
  readonly series: ReadonlyArray<SeriesSlice>;
};

const NO_HISTORY: History = {
  paths: [],
  commits: [],
  changes: [],
  logicalChanges: { by: "commit", count: 0, largest: 0 },
  files: new Map(),
  mechanical: countKinds([]),
};

const seriesSinceOf = (
  { since, until }: TimeRange,
  oldestCommit: number | null,
): string => {
  const minimum = Date.parse(
    DateTime.formatIso(
      DateTime.subtract(DateTime.makeUnsafe(until), {
        months: SERIES_MIN_MONTHS,
      }),
    ),
  );
  const wanted = Math.min(minimum, Date.parse(since));
  return new Date(
    oldestCommit === null ? wanted : Math.max(wanted, oldestCommit * 1000),
  ).toISOString();
};

export const resolveWindows = (options: {
  readonly since: string;
  readonly compare?: string | undefined;
}): Effect.Effect<Windows, InvalidSince | InvalidCompare> =>
  options.compare === undefined
    ? resolveTimeRange(options.since).pipe(
        Effect.map((current) => ({ current, previous: null })),
      )
    : resolveComparisonRanges(options.compare);

export const noHistories = ({ previous }: Windows): WindowHistories => ({
  current: NO_HISTORY,
  previous: previous === null ? null : NO_HISTORY,
  series: [],
});

export const readWindows = (
  { current, previous }: Windows,
  options: Omit<HistoryOptions, "since" | "until">,
  oldestCommit: number | null,
): Effect.Effect<WindowHistories, GitError, Git> => {
  const seriesSince = seriesSinceOf(current, oldestCommit);
  const earliest = Math.min(
    Date.parse(previous?.since ?? current.since),
    Date.parse(seriesSince),
  );
  return readHistories(
    {
      since: new Date(earliest).toISOString(),
      until: current.until,
      ...options,
    },
    {
      windowsSince: (previous ?? current).since,
      currentFrom: Math.floor(Date.parse(current.since) / 1000),
      previousFrom:
        previous === null
          ? null
          : Math.floor(Date.parse(previous.since) / 1000),
      seriesSince,
    },
  );
};

export const comparisonOf = (
  { previous }: Windows,
  histories: WindowHistories,
  oldestCommit: number | null,
): Report["comparison"] =>
  previous === null || histories.previous === null
    ? null
    : {
        previousSince: previous.since,
        previousUntil: previous.until,
        previousCommits: histories.previous.commits.length,
        previousRealCommits: realCommitCount(histories.previous),
        previousTruncated:
          oldestCommit !== null &&
          Date.parse(previous.since) < oldestCommit * 1000,
      };

export const reportWindow = (
  current: TimeRange,
  counts: Pick<Report["window"], "commits" | "realCommits" | "couplingCommits">,
  head: Pick<Head, "committedAt"> | null,
): Report["window"] => ({
  ...current,
  ...counts,
  lastCommitAt:
    head === null ? null : new Date(head.committedAt * 1000).toISOString(),
});
