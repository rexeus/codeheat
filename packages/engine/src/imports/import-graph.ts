import { Effect } from "effect";
import type { FileSystem, Path } from "effect";

import type { LanguageAdapter } from "../code/language-adapter.js";
import type { GitError } from "../git/git-errors.js";
import type { Git } from "../git/git.js";
import { packageDirectoriesOf } from "../modules/package-directories.js";
import {
  listTrackedBlobs,
  listTrackedFiles,
} from "../universe/tracked-files.js";
import type { Dependencies } from "./dependencies.js";
import { loadLinks, reachableFrom } from "./module-links.js";
import type { LinkSources, ModuleLinks, Reach } from "./module-links.js";
import { createResolver } from "./resolve.js";
import { manifestFilesFor, readWorkspace } from "./workspace-packages.js";

export type LinkOptions = {
  readonly root: string;
  readonly scope: string;
  readonly universe: ReadonlySet<string>;
  readonly adapters: ReadonlyArray<LanguageAdapter>;
};

export type ImportGraph = {
  readonly links: ReadonlyMap<string, ModuleLinks>;
  readonly reach: (file: string) => Reach;
  readonly roots: ReadonlySet<string>;
  readonly sources: LinkSources;
};

const EMPTY_IMPORT_GRAPH: ImportGraph = {
  links: new Map(),
  roots: new Set(),
  reach: (file) => reachableFrom(new Map(), file),
  sources: {
    root: "",
    adapters: [],
    resolve: () => ({ files: [], resolved: false }),
  },
};

export const rootDependencies = ({ links, roots }: ImportGraph): Dependencies =>
  new Map(
    [...roots].flatMap((file) => {
      const found = links.get(file);
      return found === undefined ? [] : [[file, found.targets]];
    }),
  );

export const readImportGraph = (
  options: LinkOptions,
  roots: ReadonlySet<string>,
): Effect.Effect<
  ImportGraph,
  GitError,
  FileSystem.FileSystem | Path.Path | Git
> =>
  Effect.gen(function* () {
    if (options.adapters.length === 0) {
      return EMPTY_IMPORT_GRAPH;
    }
    const tracked = yield* listTrackedFiles(options.scope);
    const manifests = yield* listTrackedBlobs(options.scope);
    const workspace = yield* readWorkspace(
      options.root,
      options.universe,
      packageDirectoriesOf(manifests),
      manifestFilesFor(options.scope, manifests),
    );
    const sources: LinkSources = {
      root: options.root,
      adapters: options.adapters,
      resolve: createResolver({
        universe: options.universe,
        tracked: new Set(tracked),
        ...workspace,
      }),
    };
    const links = yield* loadLinks(sources, roots);
    const reached = new Map<string, Reach>();
    const reach = (file: string): Reach => {
      const known = reached.get(file) ?? reachableFrom(links, file);
      reached.set(file, known);
      return known;
    };
    return { links, roots, reach, sources };
  });
