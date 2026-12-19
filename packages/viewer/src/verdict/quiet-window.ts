import type { Report } from "@codeheat/engine";

import { formatDay } from "../render/format.js";

export type QuietWindow = {
  readonly sentence: string;
  readonly note: string;
};

const SENTENCE =
  "No counted changes in this window, so there is nothing to judge.";

const olderCommitNote = (lastCommitAt: string): string =>
  `The newest commit of the repository was on ${formatDay(lastCommitAt)}, before this window starts. A longer window, set with --since, reaches back to it.`;

const mechanicalNote = (lastCommitAt: string): string =>
  `The commits of this window are mechanical and do not count; the newest commit of the repository was on ${formatDay(lastCommitAt)}.`;

const seriesNote = ({ series, seriesSince }: Report): string => {
  const last = series.findLast(({ changes }) => changes > 0);
  if (last !== undefined) {
    return `The last counted changes fall between ${formatDay(last.since)} and ${formatDay(last.until)}. A longer window, set with --since, would include them.`;
  }
  return seriesSince === null
    ? "Try a longer window with --since."
    : `The history from ${formatDay(seriesSince)} on has no counted changes either; try a longer window with --since.`;
};

const noteOf = (report: Report): string => {
  const { lastCommitAt, since, commits } = report.window;
  if (lastCommitAt === null) {
    return seriesNote(report);
  }
  if (lastCommitAt < since) {
    return olderCommitNote(lastCommitAt);
  }
  return commits > 0 ? mechanicalNote(lastCommitAt) : seriesNote(report);
};

export const quietWindowOf = (report: Report): QuietWindow | null =>
  report.window.realCommits === 0
    ? { sentence: SENTENCE, note: noteOf(report) }
    : null;
