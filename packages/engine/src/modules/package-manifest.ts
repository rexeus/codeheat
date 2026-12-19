import { Effect, FileSystem, Option, Schema } from "effect";

const MAX_EXPORTS_DEPTH = 8;

const decodeObject = Schema.decodeUnknownOption(
  Schema.Record(Schema.String, Schema.Unknown),
);
const decodeList = Schema.decodeUnknownOption(Schema.Array(Schema.Unknown));
const decodeString = Schema.decodeUnknownOption(Schema.String);

const childrenOf = (value: unknown): ReadonlyArray<unknown> =>
  Option.getOrElse(decodeList(value), () =>
    Option.match(decodeObject(value), {
      onNone: () => [],
      onSome: (record) => Object.values(record),
    }),
  );

const exportTargets = (exports: unknown): ReadonlyArray<string> => {
  const targets: Array<string> = [];
  const pending = [{ value: exports, depth: 0 }];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const { value, depth } = next;
    if (typeof value === "string") {
      targets.push(value);
    } else if (depth < MAX_EXPORTS_DEPTH) {
      for (const child of childrenOf(value)) {
        pending.push({ value: child, depth: depth + 1 });
      }
    }
  }
  return targets;
};

const targetsOf = (
  manifest: Record<string, unknown>,
): ReadonlyArray<string> => [
  ...["main", "module", "types"].flatMap((field) =>
    Option.toArray(decodeString(manifest[field])),
  ),
  ...exportTargets(manifest["exports"]),
];

const readManifest = (
  manifestFile: string,
): Effect.Effect<
  Record<string, unknown> | undefined,
  never,
  FileSystem.FileSystem
> =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const text = yield* Effect.option(fs.readFileString(manifestFile));
    if (Option.isNone(text)) {
      return undefined;
    }
    const parsed = yield* Effect.option(
      Effect.try(() => JSON.parse(text.value) as unknown),
    );
    return parsed.pipe(
      Option.flatMap((manifest) => decodeObject(manifest)),
      Option.getOrUndefined,
    );
  });

export const readManifestTargets = (
  manifestFile: string,
): Effect.Effect<ReadonlyArray<string>, never, FileSystem.FileSystem> =>
  Effect.map(readManifest(manifestFile), (manifest) =>
    manifest === undefined ? [] : targetsOf(manifest),
  );

const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];

const dependenciesOf = (
  manifest: Record<string, unknown>,
): ReadonlyArray<string> =>
  DEPENDENCY_FIELDS.flatMap((field) =>
    Option.match(decodeObject(manifest[field]), {
      onNone: () => [],
      onSome: (declared) => Object.keys(declared),
    }),
  );

const rootTargetsOf = (
  manifest: Record<string, unknown>,
): ReadonlyArray<string> => {
  const exports = manifest["exports"];
  const subpaths = decodeObject(exports);
  const isSubpathMap =
    Option.isSome(subpaths) &&
    Object.keys(subpaths.value).some((key) => key.startsWith("."));
  const exported = exportTargets(isSubpathMap ? subpaths.value["."] : exports);
  return exported.length > 0
    ? exported
    : ["main", "module", "types"].flatMap((field) =>
        Option.toArray(decodeString(manifest[field])),
      );
};

export type ManifestFacts = {
  readonly name: string | undefined;
  readonly rootTargets: ReadonlyArray<string>;
  readonly dependencies: ReadonlyArray<string>;
};

export const readManifestFacts = (
  manifestFile: string,
): Effect.Effect<ManifestFacts | undefined, never, FileSystem.FileSystem> =>
  Effect.map(readManifest(manifestFile), (manifest) =>
    manifest === undefined
      ? undefined
      : {
          name: Option.getOrUndefined(decodeString(manifest["name"])),
          rootTargets: rootTargetsOf(manifest),
          dependencies: dependenciesOf(manifest),
        },
  );
