import type { Module } from "../report/module.js";

export const moduleRecord = (
  path: string,
  commits: number,
  testOnly = false,
): Module => ({
  path,
  kind: "package",
  files: 4,
  testOnly,
  commits,
  localCommits: 0,
  cohesion: 0,
  radius: null,
  partners: [],
  entryPoints: [],
  interfaceCommits: 0,
  implementationCommits: 0,
  leakage: null,
  leakyInterface: false,
  depth: null,
  trend: null,
  erosion: null,
  fixDensity: null,
});
