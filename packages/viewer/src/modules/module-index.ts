import type { FileStats, Module } from "@codeheat/engine";

export type ModuleIndex = {
  readonly moduleOf: (path: string) => Module | undefined;
  readonly cohesionOf: (paths: readonly string[]) => number | null;
};

export const indexModules = (
  files: readonly FileStats[],
  modules: readonly Module[],
): ModuleIndex => {
  const byPath = new Map(modules.map((module) => [module.path, module]));
  const moduleOfFile = new Map(
    files.map(({ path, module }) => [path, byPath.get(module)]),
  );
  const moduleOf = (path: string): Module | undefined => moduleOfFile.get(path);
  return {
    moduleOf,
    cohesionOf: (paths) => {
      const known = paths.flatMap((path) => moduleOf(path)?.cohesion ?? []);
      return known.length === 0 ? null : Math.min(...known);
    },
  };
};
