import { Effect, FileSystem, Path } from "effect";

import { adapterFor } from "../code/language-adapter.js";
import type {
  LanguageAdapter,
  SourceExports,
} from "../code/language-adapter.js";
import type { Resolver } from "../imports/resolve.js";
import type { ModuleRef } from "./detect.js";
import { resolveExport } from "./export-resolution.js";
import type { ExportWorld } from "./export-resolution.js";

export type SymbolSources = {
  readonly root: string;
  readonly adapters: ReadonlyArray<LanguageAdapter>;
  readonly resolve: Resolver;
  readonly modules: ReadonlyMap<string, ModuleRef>;
};

type Visit = { readonly file: string; readonly required: boolean };

const listExports = (
  { root, adapters }: SymbolSources,
  file: string,
): Effect.Effect<
  SourceExports | undefined,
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
    return adapter.exports(file, source);
  }).pipe(Effect.orElseSucceed(() => undefined));

const fileNamedBy = (
  { resolve }: SymbolSources,
  from: string,
  specifier: string,
): string | undefined => {
  const { files, resolved } = resolve(from, specifier);
  const [target] = files;
  return resolved && files.length === 1 ? target : undefined;
};

const referencedFiles = (
  sources: SymbolSources,
  module: string,
  file: string,
  listed: SourceExports,
): ReadonlyArray<Visit> | undefined => {
  const named = listed.names.flatMap(({ binding }) =>
    "specifier" in binding && binding.specifier.startsWith(".")
      ? [binding.specifier]
      : [],
  );
  const visits: Array<Visit> = [];
  for (const specifier of listed.forwarded) {
    const target = fileNamedBy(sources, file, specifier);
    if (target === undefined || sources.modules.get(target)?.path !== module) {
      return undefined;
    }
    visits.push({ file: target, required: true });
  }
  for (const specifier of named) {
    const target = fileNamedBy(sources, file, specifier);
    if (target !== undefined && sources.modules.get(target)?.path === module) {
      visits.push({ file: target, required: false });
    }
  }
  return visits;
};

const readVisit = (
  sources: SymbolSources,
  module: string,
  { file, required }: Visit,
): Effect.Effect<
  | { readonly listed: SourceExports; readonly next: ReadonlyArray<Visit> }
  | "abort"
  | "left out",
  never,
  FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const listed = yield* listExports(sources, file);
    const next =
      listed === undefined
        ? undefined
        : referencedFiles(sources, module, file, listed);
    if (listed === undefined || next === undefined) {
      return required ? "abort" : "left out";
    }
    return { listed, next };
  });

const loadExports = (
  sources: SymbolSources,
  module: string,
  entryPoints: ReadonlyArray<string>,
): Effect.Effect<
  ReadonlyMap<string, SourceExports> | undefined,
  never,
  FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const loaded = new Map<string, SourceExports>();
    const failed = new Set<string>();
    const pending: Array<Visit> = entryPoints.map((file) => ({
      file,
      required: true,
    }));
    for (
      let visit = pending.pop();
      visit !== undefined;
      visit = pending.pop()
    ) {
      if (visit.required && failed.has(visit.file)) {
        return undefined;
      }
      if (loaded.has(visit.file) || failed.has(visit.file)) {
        continue;
      }
      const read = yield* readVisit(sources, module, visit);
      if (read === "abort") {
        return undefined;
      }
      if (read === "left out") {
        failed.add(visit.file);
        continue;
      }
      const { listed, next } = read;
      loaded.set(visit.file, listed);
      pending.push(...next);
    }
    return loaded;
  });

const candidateNames = (
  { loaded, fileOf }: ExportWorld,
  entry: string,
): ReadonlySet<string> => {
  const names = new Set<string>();
  const visited = new Set<string>();
  const pending = [entry];
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    const listed = loaded.get(file);
    if (visited.has(file) || listed === undefined) {
      continue;
    }
    visited.add(file);
    for (const { name } of listed.names) {
      if (file === entry || name !== "default") {
        names.add(name);
      }
    }
    for (const specifier of listed.forwarded) {
      const target = fileOf(file, specifier);
      if (target !== undefined) {
        pending.push(target);
      }
    }
  }
  return names;
};

export const countExportedNames = (
  sources: SymbolSources,
  module: string,
  entryPoints: ReadonlyArray<string>,
): Effect.Effect<
  number | undefined,
  never,
  FileSystem.FileSystem | Path.Path
> =>
  Effect.gen(function* () {
    const loaded = yield* loadExports(sources, module, entryPoints);
    if (loaded === undefined) {
      return undefined;
    }
    const world: ExportWorld = {
      loaded,
      fileOf: (from, specifier) => fileNamedBy(sources, from, specifier),
    };
    const exported = new Set<string>();
    for (const entry of entryPoints) {
      for (const name of candidateNames(world, entry)) {
        const { kind } = resolveExport(world, entry, name);
        if (kind === "unknown") {
          return undefined;
        }
        if (kind === "binding") {
          exported.add(name);
        }
      }
    }
    return exported.size;
  });
