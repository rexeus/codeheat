import type { FileStats } from "../report/report.js";
import { heatOf } from "./classify-heat.js";
import type { HeatWindow } from "./classify-heat.js";

export const withHeat = (
  files: ReadonlyArray<FileStats>,
  windows: ReadonlyArray<HeatWindow>,
): ReadonlyArray<FileStats> =>
  files.map((file) => ({
    ...file,
    heat: file.test ? null : heatOf(file.path, windows),
  }));
