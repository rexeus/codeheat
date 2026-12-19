import type { EntryKind } from "./evidence.js";

const NAMED_FILES = 2;

const tail = (path: string, parts: number): string =>
  path.split("/").slice(-parts).join("/");

const labelsOf = (paths: readonly string[]): string[] => {
  const deepest = Math.max(1, ...paths.map((path) => path.split("/").length));
  for (let parts = 1; parts < deepest; parts += 1) {
    const labels = paths.map((path) => tail(path, parts));
    if (new Set(labels).size === labels.length) {
      return labels;
    }
  }
  return paths.map((path) => tail(path, deepest));
};

const copiesOf = (files: readonly string[]): string => {
  const named = labelsOf(files.slice(0, NAMED_FILES)).join(", ");
  const rest = files.length - NAMED_FILES;
  return rest > 0 ? `${named} +${rest} more` : named;
};

const none = (): string => "";

const SUBJECTS: Record<EntryKind, (files: readonly string[]) => string> = {
  boundary: none,
  hotspot: none,
  clique: none,
  hub: (files) => labelsOf(files.slice(0, 1)).join(""),
  coupling: (files) => labelsOf(files.slice(0, NAMED_FILES)).join(" ↔ "),
  copies: copiesOf,
};

export const subjectOf = (kind: EntryKind, files: readonly string[]): string =>
  SUBJECTS[kind](files);
