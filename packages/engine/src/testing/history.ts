import { Effect } from "effect";

import type { GitError } from "../git/git-errors.js";
import type { Git } from "../git/git.js";
import { readHistories } from "../history/history.js";
import type { History, HistoryOptions } from "../history/history.js";

export const readHistory = (
  options: HistoryOptions,
): Effect.Effect<History, GitError, Git> =>
  readHistories(options, {
    currentFrom: Math.floor(Date.parse(options.since) / 1000),
    windowsSince: options.since,
    previousFrom: null,
    seriesSince: options.until,
  }).pipe(Effect.map(({ current }) => current));

export const readHistoryHalves = (
  options: HistoryOptions,
  splitAt: number,
): Effect.Effect<
  { readonly recent: History; readonly earlier: History },
  GitError,
  Git
> =>
  readHistories(options, {
    windowsSince: options.since,
    currentFrom: splitAt,
    previousFrom: Math.floor(Date.parse(options.since) / 1000),
    seriesSince: options.until,
  }).pipe(
    Effect.map(({ current, previous }) => ({
      recent: current,
      earlier: previous ?? current,
    })),
  );
