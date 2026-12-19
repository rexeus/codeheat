import type { Module } from "@codeheat/engine";

const LEAST_COHESIVE_LIMIT = 5;

export const leastCohesive = (
  modules: readonly Module[],
  minCommits: number,
): Module[] =>
  modules
    .filter(({ commits, testOnly }) => commits >= minCommits && !testOnly)
    .slice(0, LEAST_COHESIVE_LIMIT);
