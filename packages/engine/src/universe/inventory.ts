import { Effect, Order } from "effect";
import type { FileSystem, Path } from "effect";

import type { GitError } from "../git/git-errors.js";
import type { Git } from "../git/git.js";
import type { Complexity } from "../metrics/complexity.js";
import { isContractFile } from "./contract-files.js";
import { matchesAny } from "./globs.js";
import { isSourceLanguage } from "./languages.js";
import { measureSourceFile } from "./source-file.js";
import { listTrackedFiles, withoutGeneratedFiles } from "./tracked-files.js";

export type InventoryOptions = {
  readonly root: string;
  readonly scope: string;
  readonly include: ReadonlyArray<string>;
  readonly exclude: ReadonlyArray<string>;
};

export type InventoryFile = {
  readonly path: string;
  readonly complexity: Complexity;
};

export type Inventory = {
  readonly files: ReadonlyArray<InventoryFile>;
  readonly contracts: ReadonlyArray<string>;
};

const READ_CONCURRENCY = 16;

const EXCLUDED_DIRECTORIES = new Set([
  "vendor",
  "node_modules",
  "dist",
  "build",
  "generated",
  "__generated__",
  "tsp-output",
]);
const MINIFIED_NAME = /\.min\.[^/]+$/u;

const inExcludedDirectory = (path: string): boolean =>
  path
    .split("/")
    .slice(0, -1)
    .some((directory) => EXCLUDED_DIRECTORIES.has(directory));

const namedAsUniverse = (
  options: InventoryOptions,
): ((path: string) => boolean) => {
  const included =
    options.include.length === 0
      ? (path: string) => isSourceLanguage(path) || isContractFile(path)
      : matchesAny(options.include);
  const excluded = matchesAny(options.exclude);
  return (path) =>
    !inExcludedDirectory(path) &&
    !MINIFIED_NAME.test(path) &&
    included(path) &&
    !excluded(path);
};

export const inventory = (
  options: InventoryOptions,
): Effect.Effect<
  Inventory,
  GitError,
  Git | FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const tracked = yield* listTrackedFiles(options.scope);
    const counts = namedAsUniverse(options);
    const candidates = yield* withoutGeneratedFiles(
      tracked.filter((path) => counts(path)),
    );
    const measured = yield* Effect.forEach(
      candidates,
      (path) =>
        Effect.map(measureSourceFile(options.root, path), (complexity) =>
          complexity === undefined ? undefined : { path, complexity },
        ),
      { concurrency: READ_CONCURRENCY },
    );
    const readable = measured
      .filter((file) => file !== undefined)
      .toSorted((a, b) => Order.String(a.path, b.path));
    return {
      files: readable.filter(({ path }) => !isContractFile(path)),
      contracts: readable
        .filter(({ path }) => isContractFile(path))
        .map(({ path }) => path),
    };
  });
