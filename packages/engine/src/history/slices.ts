import { sliceRanges, sliceStarts } from "../series/slice-ranges.js";
import type { SliceRange } from "../series/slice-ranges.js";
import type { Entry } from "./scan.js";

export type EntrySlice = {
  readonly range: SliceRange;
  readonly entries: ReadonlyArray<Entry>;
};

export const sliceSeries = (
  allEntries: ReadonlyArray<Entry>,
  since: string,
  until: string,
): {
  readonly entries: ReadonlyArray<Entry>;
  readonly slices: ReadonlyArray<EntrySlice>;
} => {
  const from = Math.floor(Date.parse(since) / 1000);
  const entries = allEntries.filter(({ signals }) => signals.time >= from);
  const ranges = sliceRanges({ since, until });
  const starts = sliceStarts(ranges);
  const parts = ranges.map(() => new Array<Entry>());
  for (const entry of entries) {
    const index = starts.filter((start) => start <= entry.signals.time).length;
    parts[index]?.push(entry);
  }
  return {
    entries,
    slices: ranges.map((range, index) => ({
      range,
      entries: parts[index] ?? [],
    })),
  };
};
