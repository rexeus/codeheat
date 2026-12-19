import { Effect, FileSystem, Path } from "effect";

import { adapterFor } from "../code/language-adapter.js";
import type { LanguageAdapter } from "../code/language-adapter.js";
import type { Resolver } from "./resolve.js";

const READ_CONCURRENCY = 16;

export type ModuleLinks = {
  readonly targets: ReadonlySet<string>;
  readonly reexports: ReadonlySet<string>;
  readonly complete: boolean;
};

export type LinkSources = {
  readonly root: string;
  readonly adapters: ReadonlyArray<LanguageAdapter>;
  readonly resolve: Resolver;
};

const INERT: ModuleLinks = {
  targets: new Set(),
  reexports: new Set(),
  complete: true,
};

const readLinks = (
  { root, adapters, resolve }: LinkSources,
  file: string,
  isRoot: boolean,
): Effect.Effect<
  ModuleLinks | undefined,
  never,
  FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const adapter = adapterFor(adapters, file);
    if (adapter === undefined) {
      return undefined;
    }
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const source = yield* fs.readFileString(path.join(root, file));
    if (!isRoot && !adapter.canReexport(source)) {
      return INERT;
    }
    const found = adapter.imports(file, source);
    if (found === undefined) {
      return undefined;
    }
    const resolveAll = (specifiers: ReadonlyArray<string>) =>
      specifiers.map((specifier) => resolve(file, specifier));
    const reexported = resolveAll(found.reexports);
    const resolutions = [...resolveAll(found.imports), ...reexported];
    return {
      targets: new Set(resolutions.flatMap(({ files }) => files)),
      reexports: new Set(reexported.flatMap(({ files }) => files)),
      complete:
        !found.computed && resolutions.every(({ resolved }) => resolved),
    };
  }).pipe(Effect.orElseSucceed(() => undefined));

const absorb = (
  links: Map<string, ModuleLinks>,
  pending: ReadonlyArray<string>,
  loaded: ReadonlyArray<ModuleLinks | undefined>,
  roots: ReadonlySet<string>,
): ReadonlyArray<string> =>
  pending.flatMap((file, index) => {
    const found = loaded[index];
    if (found === undefined) {
      return [];
    }
    links.set(file, found);
    return [...(roots.has(file) ? found.targets : found.reexports)];
  });

export const loadLinks = (
  sources: LinkSources,
  roots: ReadonlySet<string>,
): Effect.Effect<
  ReadonlyMap<string, ModuleLinks>,
  never,
  FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const links = new Map<string, ModuleLinks>();
    const attempted = new Set<string>();
    let pending: ReadonlyArray<string> = [...roots];
    while (pending.length > 0) {
      const loaded = yield* Effect.forEach(
        pending,
        (file) => readLinks(sources, file, roots.has(file)),
        { concurrency: READ_CONCURRENCY },
      );
      for (const file of pending) {
        attempted.add(file);
      }
      const next = new Set(absorb(links, pending, loaded, roots));
      pending = [...next].filter((file) => !attempted.has(file));
    }
    return links;
  });

export type Reach = {
  readonly files: ReadonlySet<string>;
  readonly known: boolean;
};

export const reachableFrom = (
  links: ReadonlyMap<string, ModuleLinks>,
  start: string,
): Reach => {
  const reached = new Set(links.get(start)?.targets);
  const pending = [...reached];
  let known = true;
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    const found = links.get(file);
    known = known && found?.complete === true;
    for (const target of found?.reexports ?? []) {
      if (!reached.has(target)) {
        reached.add(target);
        pending.push(target);
      }
    }
  }
  return { files: reached, known };
};
