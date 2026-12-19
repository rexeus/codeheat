import { Effect } from "effect";

import { lines } from "./logical-changes.js";
import type { TempRepository } from "./temp-repository.js";

export type Change = {
  readonly files: ReadonlyArray<string>;
  readonly message?: string;
};

export const touching = (...files: ReadonlyArray<string>): Change => ({
  files,
});

export const repeated = (
  count: number,
  ...files: ReadonlyArray<string>
): ReadonlyArray<Change> =>
  Array.from({ length: count }, () => touching(...files));

export const createFiles = (
  repo: TempRepository,
  files: Readonly<Record<string, string>>,
  date = "2024-01-01T12:00:00Z",
) => repo.commit(date, files);

export const commitInMonth = (
  repo: TempRepository,
  month: string,
  changes: ReadonlyArray<Change>,
) =>
  Effect.gen(function* () {
    for (const [index, { files, message }] of changes.entries()) {
      const day = String(index + 1).padStart(2, "0");
      yield* repo.commit(
        `${month}-${day}T12:00:00Z`,
        Object.fromEntries(
          files.map((file) => [file, lines(index + 4, `${month} ${file}`)]),
        ),
        message ?? `change ${index + 1}`,
      );
    }
  });

const QUARTER_MONTHS = [
  "2024-07",
  "2024-10",
  "2025-01",
  "2025-04",
  "2025-07",
  "2025-10",
  "2026-01",
  "2026-04",
] as const;

export const commitQuarters = (
  repo: TempRepository,
  quarters: ReadonlyArray<ReadonlyArray<Change>>,
) =>
  Effect.gen(function* () {
    for (const [index, changes] of quarters.entries()) {
      const month = QUARTER_MONTHS.at(index - quarters.length);
      if (month !== undefined) {
        yield* commitInMonth(repo, month, changes);
      }
    }
  });

export const FILE_A = "packages/a/a.ts";
export const FILE_B = "packages/b/b.ts";

export const createTwoPackages = (repo: TempRepository, date?: string) =>
  createFiles(
    repo,
    {
      "packages/a/package.json": '{ "name": "a" }\n',
      "packages/b/package.json": '{ "name": "b" }\n',
      [FILE_A]: lines(3, "a"),
      [FILE_B]: lines(3, "b"),
    },
    date,
  );

export const quartersSpreading = (
  both: ReadonlyArray<number>,
  perQuarter = 10,
): ReadonlyArray<ReadonlyArray<Change>> =>
  both.map((count) => [
    ...repeated(count, FILE_A, FILE_B),
    ...repeated(perQuarter - count, FILE_A),
  ]);
