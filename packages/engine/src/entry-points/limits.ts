import type { Report } from "../report/report.js";

export type EntryLimits = Pick<
  Report["thresholds"],
  | "minEntryHeatShare"
  | "maxEntryContainment"
  | "minEntryChronicShare"
  | "minEntryChanges"
  | "minEntryCouplingChanges"
  | "minEntryScore"
  | "maxEntriesPerKind"
  | "maxEntries"
>;

export const ENTRY_THRESHOLDS: EntryLimits = {
  minEntryHeatShare: 0.02,
  maxEntryContainment: 0.75,
  minEntryChronicShare: 0.5,
  minEntryChanges: 3,
  minEntryCouplingChanges: 5,
  minEntryScore: 0.005,
  maxEntriesPerKind: 6,
  maxEntries: 10,
};
