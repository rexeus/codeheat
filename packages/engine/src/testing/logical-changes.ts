import { Effect } from "effect";

import { Git } from "../git/git.js";
import type { History, HistoryOptions } from "../history/history.js";
import { readHistory } from "./history.js";
import type { TempRepository } from "./temp-repository.js";

export const lines = (count: number, tag: string): string =>
  Array.from({ length: count }, (_, index) => `${tag} ${index}\n`).join("");

export const startOn = (repo: TempRepository, files: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    yield* repo.git("symbolic-ref", "HEAD", "refs/heads/main");
    yield* repo.commit(
      "2025-12-01T12:00:00Z",
      Object.fromEntries(files.map((file) => [file, lines(3, file)])),
      "chore: start",
    );
  });

export const readChanges = (
  repo: TempRepository,
  universe: ReadonlyArray<string>,
  options: Partial<HistoryOptions> = {},
) =>
  readHistory({
    since: "2026-01-01T00:00:00.000Z",
    until: "2026-12-31T00:00:00.000Z",
    skipCommits: new Set(),
    universe: new Set(universe),
    ...options,
  }).pipe(Effect.provide(Git.layer(repo.directory)));

export const pathsOfChanges = (history: History): Array<Array<string>> =>
  history.changes
    .map(({ files }) =>
      Array.from(files, (id) => history.paths[id] ?? "").toSorted(),
    )
    .toSorted((a, b) => a.join().localeCompare(b.join()));

export const mergeRefs = (
  repo: TempRepository,
  date: string,
  refs: ReadonlyArray<string>,
  messages: ReadonlyArray<string>,
) =>
  repo.gitAt(
    date,
    "merge",
    "--no-ff",
    "--quiet",
    ...messages.flatMap((message) => ["--message", message]),
    ...refs,
  );

export const mergePullRequest = (
  repo: TempRepository,
  date: string,
  branch: string,
  number: number,
) =>
  mergeRefs(
    repo,
    date,
    [branch],
    [`Merge pull request #${number} from org/${branch}`],
  );

export const branchOff = (
  repo: TempRepository,
  name: string,
  firstDay: number,
  files: ReadonlyArray<string>,
) =>
  Effect.gen(function* () {
    yield* repo.git("checkout", "--quiet", "-b", name, "main");
    for (const [index, file] of files.entries()) {
      const day = String(firstDay + index).padStart(2, "0");
      yield* repo.commit(`2026-03-${day}T12:00:00Z`, {
        [file]: lines(4, `${file} ${name}`),
      });
    }
    yield* repo.git("checkout", "--quiet", "main");
  });
