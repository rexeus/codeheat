import { Effect, Path } from "effect";
import type { FileSystem } from "effect";

import { packageMainEntries } from "../modules/entry-points.js";
import { packageOf } from "../modules/package-directories.js";
import { readManifestFacts } from "../modules/package-manifest.js";
import { directoryOf } from "./relative-path.js";
import type { WorkspacePackage } from "./resolve.js";

export type Workspace = {
  readonly packages: ReadonlyMap<string, WorkspacePackage>;
  readonly ambiguous: ReadonlySet<string>;
  readonly dependencies: ReadonlySet<string>;
};

type Claim = {
  readonly name: string;
  readonly directory: string;
  readonly rootTargets: ReadonlyArray<string>;
  readonly files: ReadonlyArray<string>;
  readonly ownsFiles: boolean;
};

const registered = (
  claims: ReadonlyArray<Claim>,
): Pick<Workspace, "packages" | "ambiguous"> => {
  const ownerNames = new Set(
    claims.filter(({ ownsFiles }) => ownsFiles).map(({ name }) => name),
  );
  const packages = new Map<string, WorkspacePackage>();
  const ambiguous = new Set<string>();
  for (const claim of claims) {
    if (!claim.ownsFiles && ownerNames.has(claim.name)) {
      continue;
    }
    if (packages.has(claim.name)) {
      ambiguous.add(claim.name);
    }
    packages.set(claim.name, {
      directory: claim.directory,
      entryPoints: packageMainEntries(
        claim.directory,
        claim.rootTargets,
        claim.files,
      ),
    });
  }
  return { packages, ambiguous };
};

export const readWorkspace = (
  root: string,
  universe: Iterable<string>,
  packages: ReadonlySet<string>,
  manifestFiles: ReadonlyArray<string>,
): Effect.Effect<Workspace, never, FileSystem.FileSystem | Path.Path> =>
  Effect.gen(function* () {
    const path = yield* Path.Path;
    const owned = new Map<string, Array<string>>();
    for (const file of universe) {
      const home = packageOf(file, packages);
      if (home !== undefined) {
        owned.set(home, [...(owned.get(home) ?? []), file]);
      }
    }
    const universeFiles = [...universe];
    const claims: Array<Claim> = [];
    const dependencies = new Set<string>();
    for (const manifestFile of manifestFiles) {
      const facts = yield* readManifestFacts(path.join(root, manifestFile));
      if (facts === undefined) {
        continue;
      }
      for (const dependency of facts.dependencies) {
        dependencies.add(dependency);
      }
      const directory = directoryOf(manifestFile);
      const ownFiles = owned.get(directory);
      const files =
        ownFiles ??
        universeFiles.filter((file) => file.startsWith(`${directory}/`));
      if (facts.name !== undefined && files.length > 0) {
        claims.push({
          name: facts.name,
          directory,
          rootTargets: facts.rootTargets,
          files,
          ownsFiles: ownFiles !== undefined,
        });
      }
    }
    return { ...registered(claims), dependencies };
  });

export const manifestFilesFor = (
  scope: string,
  tracked: Iterable<string>,
): ReadonlyArray<string> => {
  const parts = scope === "." ? [] : scope.split("/");
  const above = [
    "package.json",
    ...parts.map(
      (_, index) => `${parts.slice(0, index + 1).join("/")}/package.json`,
    ),
  ];
  const inScope = [...tracked].filter(
    (file) => file === "package.json" || file.endsWith("/package.json"),
  );
  return [...new Set([...above, ...inScope])];
};
