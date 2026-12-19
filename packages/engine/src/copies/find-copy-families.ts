import { Effect, FileSystem, Path } from "effect";

import type { History } from "../history/history.js";
import type { CopyFamily } from "../report/copy-family.js";
import type { Coupling } from "../report/report.js";
import { familiesOf } from "./families.js";
import { jaccard, shinglesOf } from "./similarity.js";
import { tokenize } from "./tokenize.js";

export const MIN_COPY_SIMILARITY = 0.5;
const MIN_SHINGLES = 20;
const READ_CONCURRENCY = 16;

const readShingles = (root: string, file: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const text = yield* fs.readFileString(path.join(root, file));
    const shingles = shinglesOf(tokenize(text));
    return shingles.size >= MIN_SHINGLES ? shingles : undefined;
  }).pipe(Effect.orElseSucceed(() => undefined));

export const findCopyFamilies = (
  root: string,
  couplings: ReadonlyArray<Coupling>,
  history: History,
): Effect.Effect<
  ReadonlyArray<CopyFamily>,
  never,
  FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const candidates = couplings.filter(({ testPair }) => !testPair);
    const files = [...new Set(candidates.flatMap(({ a, b }) => [a, b]))];
    const shingles = new Map(
      yield* Effect.forEach(
        files,
        (file) =>
          Effect.map(
            readShingles(root, file),
            (found) => [file, found] as const,
          ),
        { concurrency: READ_CONCURRENCY },
      ),
    );
    const similarityOf = (a: string, b: string): number => {
      const shinglesA = shingles.get(a);
      const shinglesB = shingles.get(b);
      return shinglesA === undefined || shinglesB === undefined
        ? 0
        : jaccard(shinglesA, shinglesB);
    };
    const links = candidates.filter(
      ({ a, b }): boolean => similarityOf(a, b) >= MIN_COPY_SIMILARITY,
    );
    return familiesOf(links, history, similarityOf);
  });
