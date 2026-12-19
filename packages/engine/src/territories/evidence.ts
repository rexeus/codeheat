import type { TestAttachment } from "./attach-tests.js";
import { ancestorDirectories } from "./folders.js";
import type { TerritoryFile } from "./node-measures.js";
import type { Evidence } from "./part.js";

const MIN_CHANGES = 8;
const MIN_SIZE_BOUND = 50;
const MAX_SIZE_BOUND = 150;

export type EvidenceInput = {
  readonly files: ReadonlyArray<TerritoryFile>;
  readonly changes: ReadonlyArray<ReadonlyArray<string>>;
  readonly minChanges: number;
};

const unitOf = (
  path: string,
  units: ReadonlySet<string>,
  attachment: TestAttachment,
): string | undefined =>
  units.has(path) ? path : attachment.pairedWith.get(path);

const heatOfFile = (file: TerritoryFile): number =>
  file.changes * (file.loc + file.complexity.total);

const placedHeat = (
  files: ReadonlyArray<TerritoryFile>,
  attachment: TestAttachment,
): ReadonlyMap<string, number> => {
  const placed = new Map<string, number>();
  for (const file of files) {
    const home = attachment.placedIn.get(file.path);
    for (const directory of home === undefined
      ? []
      : ancestorDirectories(`${home === "" ? "" : `${home}/`}x`)) {
      placed.set(directory, (placed.get(directory) ?? 0) + heatOfFile(file));
    }
  }
  return placed;
};

const heatByUnit = (
  files: ReadonlyArray<TerritoryFile>,
  units: ReadonlySet<string>,
  attachment: TestAttachment,
): ReadonlyMap<string, number> => {
  const heat = new Map<string, number>();
  for (const file of files) {
    const unit = unitOf(file.path, units, attachment);
    if (unit !== undefined) {
      heat.set(unit, (heat.get(unit) ?? 0) + heatOfFile(file));
    }
  }
  return heat;
};

export const evidenceOf = (
  { files, changes, minChanges }: EvidenceInput,
  attachment: TestAttachment,
): Evidence => {
  const units = new Set(attachment.units);
  const touched = changes
    .map((paths) => [
      ...new Set(
        paths.flatMap((path) => unitOf(path, units, attachment) ?? []),
      ),
    ])
    .filter((touchedFiles) => touchedFiles.length > 0);
  const byFile = new Map<string, Array<number>>();
  for (const [index, touchedFiles] of touched.entries()) {
    for (const file of touchedFiles) {
      const indices = byFile.get(file) ?? [];
      indices.push(index);
      byFile.set(file, indices);
    }
  }
  const total = attachment.units.length;
  return {
    total,
    changeCount: touched.length,
    byFile,
    changes: touched,
    minChanges: Math.max(MIN_CHANGES, minChanges),
    sizeBound: Math.min(
      MAX_SIZE_BOUND,
      Math.max(MIN_SIZE_BOUND, Math.floor(total / 4)),
    ),
    heat: heatByUnit(files, units, attachment),
    placed: placedHeat(files, attachment),
    totalHeat: files.reduce((sum, file) => sum + heatOfFile(file), 0),
  };
};
