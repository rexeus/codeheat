import type { Module } from "../report/module.js";
import { roundReported } from "../report/precision.js";
import type { FileStats } from "../report/report.js";

type WindowMeasure = {
  readonly realCommits: number;
  readonly files: ReadonlyArray<FileStats>;
  readonly modules: ReadonlyArray<Module>;
};

const withFileTrends = (
  current: WindowMeasure,
  previous: WindowMeasure,
): ReadonlyArray<FileStats> => {
  if (current.realCommits === 0 || previous.realCommits === 0) {
    return current.files;
  }
  const before = new Map(previous.files.map((file) => [file.path, file]));
  return current.files.map((file) => {
    const previousScore = before.get(file.path)?.score ?? 0;
    const previousRevisions = before.get(file.path)?.revisions ?? 0;
    return {
      ...file,
      trend: {
        previousScore,
        previousRevisions,
        scoreDelta: roundReported(file.score - previousScore),
        newlyActive: file.revisions > 0 && previousRevisions === 0,
      },
    };
  });
};

const withModuleTrends = (
  current: ReadonlyArray<Module>,
  previous: ReadonlyArray<Module>,
  minModuleCommits: number,
): ReadonlyArray<Module> => {
  const before = new Map(previous.map((module) => [module.path, module]));
  return current.map((module) => {
    const earlier = before.get(module.path);
    if (
      earlier === undefined ||
      module.cohesion === null ||
      earlier.cohesion === null ||
      module.commits < minModuleCommits ||
      earlier.commits < minModuleCommits
    ) {
      return module;
    }
    return {
      ...module,
      trend: {
        previousCohesion: earlier.cohesion,
        cohesionDelta: roundReported(module.cohesion - earlier.cohesion),
      },
    };
  });
};

export const withTrends = (
  current: WindowMeasure,
  previous: WindowMeasure,
  minModuleCommits: number,
): Pick<WindowMeasure, "files" | "modules"> => ({
  files: withFileTrends(current, previous),
  modules: withModuleTrends(
    current.modules,
    previous.modules,
    minModuleCommits,
  ),
});
