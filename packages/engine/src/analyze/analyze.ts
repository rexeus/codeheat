import { Effect, Path } from "effect";
import type { FileSystem } from "effect";
import type { ChildProcessSpawner } from "effect/process";

import type { LanguageAdapter } from "../code/language-adapter.js";
import type { GitError } from "../git/git-errors.js";
import { Git } from "../git/git.js";
import {
  readHead,
  readOldestCommitTime,
  readShallowBoundary,
  repositoryRoot,
  repositoryScope,
} from "../git/repository.js";
import type { HistoryOptions } from "../history/history.js";
import { withDepths } from "../modules/depth.js";
import type { Report } from "../report/report.js";
import { judgeVerdict } from "../verdict/judge-verdict.js";
import type { InvalidCompare, InvalidSince } from "./analysis-window.js";
import { measureLinked } from "./measure-linked.js";
import { readUniverse } from "./read-universe.js";
import { setAsideUbiquitous } from "./set-aside-ubiquitous.js";
import {
  comparisonOf,
  noHistories,
  readWindows,
  reportWindow,
  resolveWindows,
} from "./windows.js";
import type { Windows } from "./windows.js";

export type AnalyzeError = GitError | InvalidSince | InvalidCompare;

export type AnalyzeOptions = {
  readonly cwd: string;
  readonly scope?: string | undefined;
  readonly since: string;
  readonly compare?: string | undefined;
  readonly include: ReadonlyArray<string>;
  readonly exclude: ReadonlyArray<string>;
  readonly entry: ReadonlyArray<string>;
  readonly adapters: ReadonlyArray<LanguageAdapter>;
  readonly toolVersion: string;
};

const readTimeline = (
  windows: Windows,
  {
    head,
    ...options
  }: Omit<HistoryOptions, "since" | "until"> & {
    readonly head: string | null;
  },
) =>
  Effect.gen(function* () {
    const oldestCommit = head === null ? null : yield* readOldestCommitTime;
    const histories =
      head === null
        ? noHistories(windows)
        : yield* readWindows(windows, options, oldestCommit);
    return { histories, oldestCommit };
  });

const totalsOf = ({
  files,
  contracts,
  couplings,
  modules,
}: Pick<Report, "files" | "contracts" | "couplings" | "modules">) => ({
  files: files.length,
  contracts: contracts.length,
  couplings: couplings.length,
  modules: modules.length,
});

const verdictOf = (
  {
    territories,
    erosion,
    thresholds,
  }: Pick<Report, "territories" | "erosion" | "thresholds">,
  realCommits: number,
) => judgeVerdict({ territories, erosion, realCommits, limits: thresholds });

const analyzeRepository = (
  options: AnalyzeOptions,
  root: string,
  scope: string,
  windows: Windows,
) =>
  Effect.gen(function* () {
    const path = yield* Path.Path;
    const head = yield* readHead;
    const shallowBoundary = yield* readShallowBoundary(root);
    const { depths, ...universe } = yield* readUniverse({
      ...options,
      root,
      scope,
    });
    const timeline = yield* readTimeline(windows, {
      head: head?.commit ?? null,
      skipCommits: shallowBoundary ?? new Set(),
      universe: new Set([
        ...universe.files.map((file) => file.path),
        ...universe.contracts.keys(),
      ]),
    });
    const { histories, ubiquitousFiles } = setAsideUbiquitous(
      timeline.histories,
      new Set(universe.contracts.keys()),
    );
    const { commits, realCommits, couplingCommits, thresholds, ...measured } =
      yield* measureLinked(
        options.adapters,
        { root, scope },
        universe,
        histories,
      );
    return {
      schemaVersion: 1,
      tool: { name: "codeheat", version: options.toolVersion },
      generatedAt: windows.current.until,
      repository: {
        name: path.basename(root),
        head: head?.commit ?? null,
        scope,
        shallow: shallowBoundary !== undefined,
      },
      window: reportWindow(
        windows.current,
        { commits, realCommits, couplingCommits },
        head,
      ),
      comparison: comparisonOf(windows, histories, timeline.oldestCommit),
      verdict: verdictOf({ ...measured, thresholds }, realCommits),
      thresholds,
      totals: totalsOf(measured),
      ...measured,
      ubiquitousFiles,
      modules: withDepths(measured.modules, depths),
    } satisfies Report;
  });

export const analyze = (
  options: AnalyzeOptions,
): Effect.Effect<
  Report,
  AnalyzeError,
  ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const windows = yield* resolveWindows(options);
    const root = yield* repositoryRoot(options.cwd);
    const scope =
      options.scope === undefined
        ? "."
        : yield* repositoryScope(root, options.cwd, options.scope);
    return yield* analyzeRepository(options, root, scope, windows).pipe(
      Effect.provide(Git.layer(root)),
    );
  });
