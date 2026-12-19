import type { FileHeat } from "../entry-points/file-heat.js";

export const TENTH_EACH: FileHeat = {
  share: (paths) => new Set(paths).size / 10,
  weighted: (weights) =>
    [...weights].reduce((sum, [, weight]) => sum + weight / 10, 0),
  changesOf: () => 10,
};
