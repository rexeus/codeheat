import { AnalysisWindow } from "./analysis-window.js";
import { LogicalChanges } from "./logical-changes.js";
import { MechanicalCommits } from "./mechanical-commits.js";

export const WindowFields = {
  window: AnalysisWindow,
  mechanicalCommits: MechanicalCommits,
  logicalChanges: LogicalChanges,
};
