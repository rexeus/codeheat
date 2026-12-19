import { splitByDirectory } from "./directory-split.js";
import { packageOf } from "./package-directories.js";
import { isTestPath } from "./test-path.js";

export type ModuleRef = {
  readonly path: string;
  readonly kind: "package" | "directory";
};

const directoryModules = (
  files: ReadonlyArray<string>,
): ReadonlyMap<string, ModuleRef> =>
  new Map(
    [...splitByDirectory(files)].map(([file, path]) => [
      file,
      { path, kind: "directory" },
    ]),
  );

const packagesThenDirectories = (
  files: ReadonlyArray<string>,
  packages: ReadonlySet<string>,
): ReadonlyMap<string, ModuleRef> => {
  const assigned = new Map<string, ModuleRef>();
  const outside: Array<string> = [];
  for (const file of files) {
    const home = packageOf(file, packages);
    if (home === undefined) {
      outside.push(file);
    } else {
      assigned.set(file, { path: home, kind: "package" });
    }
  }
  return new Map([...assigned, ...directoryModules(outside)]);
};

const DOMINANT_MODULE_PERCENT = 70;

const MIN_DOMINANT_MODULE_FILES = 20;

type ModuleFiles = {
  readonly ref: ModuleRef;
  readonly files: ReadonlyArray<string>;
};

const filesByModule = (
  assigned: ReadonlyMap<string, ModuleRef>,
): ReadonlyArray<ModuleFiles> => {
  const grouped = new Map<string, { ref: ModuleRef; files: Array<string> }>();
  for (const [file, ref] of assigned) {
    const group = grouped.get(ref.path) ?? { ref, files: [] };
    group.files.push(file);
    grouped.set(ref.path, group);
  }
  return [...grouped.values()];
};

const dominantModule = (
  assigned: ReadonlyMap<string, ModuleRef>,
): ModuleFiles | undefined => {
  const modules = filesByModule(assigned);
  const dominant = modules.find(
    ({ files }) =>
      files.length >= MIN_DOMINANT_MODULE_FILES &&
      100 * files.length > DOMINANT_MODULE_PERCENT * assigned.size,
  );
  const hasOtherPackage = modules.some(
    ({ ref, files }) =>
      ref.path !== dominant?.ref.path &&
      ref.kind === "package" &&
      !files.every((file) => isTestPath(file)),
  );
  return dominant?.ref.kind === "package" && hasOtherPackage
    ? undefined
    : dominant;
};

const splitDominant = (
  assigned: ReadonlyMap<string, ModuleRef>,
): ReadonlyMap<string, ModuleRef> => {
  const dominant = dominantModule(assigned);
  if (dominant === undefined) {
    return assigned;
  }
  const parts = directoryModules(dominant.files);
  const splits = new Set([...parts.values()].map(({ path }) => path)).size > 1;
  return splits ? splitDominant(new Map([...assigned, ...parts])) : assigned;
};

export const detectModules = (
  files: ReadonlyArray<string>,
  packages: ReadonlySet<string>,
): ReadonlyMap<string, ModuleRef> => {
  const assigned = packagesThenDirectories(files, packages);
  const moduleCount = new Set([...assigned.values()].map(({ path }) => path))
    .size;
  return splitDominant(moduleCount < 2 ? directoryModules(files) : assigned);
};
