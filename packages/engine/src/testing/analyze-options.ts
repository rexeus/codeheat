import type { AnalyzeOptions } from "../analyze/analyze.js";
import type { TempRepository } from "./temp-repository.js";

export const analyzeOptionsFor = (
  repo: Pick<TempRepository, "directory">,
  overrides: Partial<AnalyzeOptions> = {},
): AnalyzeOptions => ({
  cwd: repo.directory,
  since: "12m",
  include: [],
  exclude: [],
  entry: [],
  adapters: [],
  toolVersion: "0.0.0-test",
  ...overrides,
});
