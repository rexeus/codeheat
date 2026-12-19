import { Effect, Order, Path } from "effect";
import type { FileSystem } from "effect";

import { matchesAny } from "../universe/globs.js";
import type { ModuleRef } from "./detect.js";
import { packageOf } from "./package-directories.js";
import { readManifestTargets } from "./package-manifest.js";

const CONVENTIONAL_ENTRY =
  /^(index\.[cm]?[jt]sx?|mod\.rs|lib\.rs|__init__\.py)$/u;
const CODE_FILE = /\.[cm]?[jt]sx?$/u;
const CONFIG_FILE = /\.config\.[cm]?[jt]s$/u;
const BUILD_DIRECTORIES = ["dist/", "build/"];

type ModuleFiles = {
  readonly kind: ModuleRef["kind"];
  readonly files: ReadonlyArray<string>;
};

const joinPath = (directory: string, relative: string): string =>
  directory === "." ? relative : `${directory}/${relative}`;

const directoryOf = (file: string): string =>
  file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : ".";

const nameOf = (file: string): string => file.slice(file.lastIndexOf("/") + 1);

const stemOf = (file: string): string => file.replace(/(\.d)?\.[^./]+$/u, "");

export const isConfigFile = (file: string): boolean => CONFIG_FILE.test(file);

const isManifestCode = (file: string): boolean =>
  CODE_FILE.test(file) && !isConfigFile(file);

const isConventionalEntry = (module: string, file: string): boolean =>
  [module, joinPath(module, "src")].includes(directoryOf(file)) &&
  CONVENTIONAL_ENTRY.test(nameOf(file));

const escapeRegExp = (text: string): string =>
  text.replaceAll(/[.+?^${}()|[\]\\]/gu, String.raw`\$&`);

const matching = (
  pattern: string,
  candidates: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const wildcard = new RegExp(
    `^${pattern
      .split("*")
      .map((part) => escapeRegExp(part))
      .join(".*")}$`,
    "u",
  );
  return candidates.filter((candidate) => wildcard.test(candidate));
};

const resolveTarget = (
  module: string,
  target: string,
  files: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const relative = target.replace(/^\.\//u, "");
  const named = matching(joinPath(module, relative), files);
  if (named.length > 0) {
    return named;
  }
  const build = BUILD_DIRECTORIES.find((directory) =>
    relative.startsWith(directory),
  );
  const builtStem = stemOf(relative.slice((build ?? "").length));
  const stems = [
    joinPath(module, relative),
    ...(build === undefined
      ? []
      : [joinPath(module, `src/${builtStem}`), joinPath(module, builtStem)]),
  ];
  const stemmed = stems.map((stem) =>
    files.filter((file) => matching(stem, [stemOf(file)]).length > 0),
  );
  return stemmed.find((matches) => matches.length > 0) ?? [];
};

const detectEntryPoints = (
  module: string,
  files: ReadonlyArray<string>,
  manifest: {
    readonly directory: string;
    readonly targets: ReadonlyArray<string>;
  },
): ReadonlyArray<string> => {
  const code = files.filter((file) => isManifestCode(file));
  return [
    ...new Set([
      ...manifest.targets.flatMap((target) =>
        resolveTarget(manifest.directory, target, code),
      ),
      ...files.filter((file) => isConventionalEntry(module, file)),
    ]),
  ].toSorted(Order.String);
};

const groupByModule = (
  modules: ReadonlyMap<string, ModuleRef>,
): ReadonlyMap<string, ModuleFiles> => {
  const grouped = new Map<
    string,
    { kind: ModuleRef["kind"]; files: string[] }
  >();
  for (const [file, { path, kind }] of modules) {
    const group = grouped.get(path) ?? { kind, files: [] };
    group.files.push(file);
    grouped.set(path, group);
  }
  return grouped;
};

export const packageMainEntries = (
  module: string,
  rootTargets: ReadonlyArray<string>,
  files: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const code = files.filter((file) => isManifestCode(file));
  const named = rootTargets.flatMap((target) =>
    resolveTarget(module, target, code),
  );
  const found =
    named.length > 0
      ? named
      : files.filter((file) => isConventionalEntry(module, file));
  return [...new Set(found)].toSorted(Order.String);
};

const manifestDirectory = (
  module: string,
  kind: ModuleRef["kind"],
  files: ReadonlyArray<string>,
  packages: ReadonlySet<string>,
): string | undefined => {
  if (kind === "package") {
    return module;
  }
  const homes = new Set(files.map((file) => packageOf(file, packages)));
  const [home] = homes;
  return homes.size === 1 ? home : undefined;
};

export const findEntryPoints = (
  root: string,
  modules: ReadonlyMap<string, ModuleRef>,
  packages: ReadonlySet<string>,
  globs: ReadonlyArray<string>,
): Effect.Effect<
  ReadonlyMap<string, ReadonlyArray<string>>,
  never,
  FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const path = yield* Path.Path;
    const isEntry = matchesAny(globs);
    const entryPoints = new Map<string, ReadonlyArray<string>>();
    for (const [module, { kind, files }] of groupByModule(modules)) {
      if (globs.length > 0) {
        entryPoints.set(
          module,
          files.filter((file) => isEntry(file)).toSorted(Order.String),
        );
        continue;
      }
      const directory = manifestDirectory(module, kind, files, packages);
      const targets =
        directory === undefined
          ? []
          : yield* readManifestTargets(
              path.join(root, directory, "package.json"),
            );
      entryPoints.set(
        module,
        detectEntryPoints(module, files, {
          directory: directory ?? module,
          targets,
        }),
      );
    }
    return entryPoints;
  });
