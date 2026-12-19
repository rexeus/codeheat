import { isAccountedExternal, splitPackageName } from "./external-modules.js";
import {
  candidateStages,
  directoryOf,
  isAssetPath,
  isRelative,
  isTypeScriptFile,
  namesOf,
  joinPath,
  withoutQuery,
} from "./relative-path.js";

export type WorkspacePackage = {
  readonly directory: string;
  readonly entryPoints: ReadonlyArray<string>;
};

type Resolution = {
  readonly files: ReadonlyArray<string>;
  readonly resolved: boolean;
};

export type Resolver = (from: string, specifier: string) => Resolution;

export type ResolveWorld = {
  readonly universe: ReadonlySet<string>;
  readonly tracked: ReadonlySet<string>;
  readonly packages: ReadonlyMap<string, WorkspacePackage>;
  readonly ambiguous: ReadonlySet<string>;
  readonly dependencies: ReadonlySet<string>;
};

const UNRESOLVED: Resolution = { files: [], resolved: false };
const ACCOUNTED: Resolution = { files: [], resolved: true };

export const createResolver = (world: ResolveWorld): Resolver => {
  const { universe, tracked, packages, ambiguous, dependencies } = world;
  const localNames = namesOf(universe);

  const code = (from: string, base: string | undefined): Resolution => {
    const stages =
      base === undefined ? [] : candidateStages(base, isTypeScriptFile(from));
    for (const stage of stages) {
      const found = stage.filter((candidate) => universe.has(candidate));
      if (found.length > 0) {
        return { files: found, resolved: true };
      }
    }
    return UNRESOLVED;
  };

  const relative = (from: string, specifier: string): Resolution => {
    const target = joinPath(directoryOf(from), withoutQuery(specifier));
    if (target !== undefined && isAssetPath(target) && tracked.has(target)) {
      return ACCOUNTED;
    }
    return code(from, target);
  };

  const workspace = (
    from: string,
    { directory, entryPoints }: WorkspacePackage,
    subpath: string,
  ): Resolution => {
    if (subpath === "") {
      return entryPoints.length === 0
        ? UNRESOLVED
        : { files: entryPoints, resolved: true };
    }
    const direct = code(from, joinPath(directory, subpath));
    return direct.resolved
      ? direct
      : code(from, joinPath(directory, `src/${subpath}`));
  };

  return (from, specifier) => {
    if (isRelative(specifier)) {
      return relative(from, specifier);
    }
    const { name, subpath } = splitPackageName(specifier);
    if (ambiguous.has(name)) {
      return UNRESOLVED;
    }
    const workspacePackage = packages.get(name);
    if (workspacePackage !== undefined) {
      return workspace(from, workspacePackage, subpath);
    }
    return isAccountedExternal(specifier, dependencies, localNames)
      ? ACCOUNTED
      : UNRESOLVED;
  };
};
