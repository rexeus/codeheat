import { scoreFiles } from "../hotspots/hotspots.js";
import type { FileMeasure } from "../hotspots/hotspots.js";

export const HOT_TOP_SHARE = 0.1;

export const hotFiles = (
  measures: ReadonlyArray<
    Pick<FileMeasure, "path" | "revisions" | "complexity">
  >,
): ReadonlySet<string> => {
  const scores = scoreFiles(measures);
  const cutOff = scores
    .toSorted((a, b) => b - a)
    .at(Math.ceil(HOT_TOP_SHARE * measures.length) - 1);
  if (cutOff === undefined || cutOff <= 0) {
    return new Set();
  }
  return new Set(
    measures.flatMap(({ path }, index) =>
      (scores[index] ?? 0) >= cutOff ? [path] : [],
    ),
  );
};
