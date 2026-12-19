import type { FileStats } from "@codeheat/engine";

import { comparableChange } from "../color/change-scale.js";
import type { TileChange } from "../color/change-scale.js";

export type FileNode = {
  readonly kind: "file";
  readonly name: string;
  readonly path: string;
  readonly file: FileStats;
};

export type AggregateNode = {
  readonly kind: "aggregate";
  readonly name: string;
  readonly directory: string;
  readonly count: number;
  readonly paths: readonly string[];
  readonly loc: number;
  readonly score: number;
  readonly change: TileChange | null;
};

export type DirectoryNode = {
  readonly kind: "directory";
  readonly name: string;
  readonly path: string;
  readonly children: readonly TreeNode[];
};

export type LeafNode = FileNode | AggregateNode;
export type TreeNode = DirectoryNode | LeafNode;

const AGGREGATION_FILE_THRESHOLD = 8000;
const SMALL_FILE_LOC_SHARE = 0.0002;

type DirectoryDraft = {
  readonly name: string;
  readonly path: string;
  readonly directories: Map<string, DirectoryDraft>;
  readonly files: FileNode[];
};

const draftDirectory = (name: string, path: string): DirectoryDraft => ({
  name,
  path,
  directories: new Map(),
  files: [],
});

const insertFile = (root: DirectoryDraft, file: FileStats): void => {
  const segments = file.path.split("/");
  const name = segments.pop() ?? file.path;
  let directory = root;
  for (const segment of segments) {
    const path =
      directory.path === "" ? segment : `${directory.path}/${segment}`;
    let next = directory.directories.get(segment);
    if (next === undefined) {
      next = draftDirectory(segment, path);
      directory.directories.set(segment, next);
    }
    directory = next;
  }
  directory.files.push({ kind: "file", name, path: file.path, file });
};

const changeOf = (files: readonly FileNode[]): TileChange | null =>
  files.reduce<TileChange | null>((extremes, { file }) => {
    const delta = comparableChange(file.trend);
    if (delta === null) {
      return extremes;
    }
    return {
      rise: Math.max(extremes?.rise ?? 0, delta),
      drop: Math.min(extremes?.drop ?? 0, delta),
    };
  }, null);

const aggregate = (
  directory: string,
  files: readonly FileNode[],
): AggregateNode => ({
  kind: "aggregate",
  name: `${files.length} small files`,
  directory,
  count: files.length,
  paths: files.map(({ path }) => path),
  loc: files.reduce((sum, { file }) => sum + file.loc, 0),
  score: files.reduce((hottest, { file }) => Math.max(hottest, file.score), 0),
  change: changeOf(files),
});

type Aggregation = {
  readonly smallerThan: number;
  readonly keep: ReadonlySet<string>;
};

const mergeSmallFiles = (
  directory: string,
  files: readonly FileNode[],
  { smallerThan, keep }: Aggregation,
): LeafNode[] => {
  const small: FileNode[] = [];
  const kept: FileNode[] = [];
  for (const node of files) {
    const isSmall = node.file.loc < smallerThan && !keep.has(node.path);
    (isSmall ? small : kept).push(node);
  }
  return small.length < 2 ? [...files] : [...kept, aggregate(directory, small)];
};

const finish = (
  draft: DirectoryDraft,
  aggregation: Aggregation,
): DirectoryNode => {
  const directories = [...draft.directories.values()].map((child) =>
    finish(child, aggregation),
  );
  const children: TreeNode[] = [
    ...directories,
    ...mergeSmallFiles(draft.path, draft.files, aggregation),
  ];
  const [only] = children;
  if (
    only?.kind === "directory" &&
    children.length === 1 &&
    draft.path !== ""
  ) {
    return { ...only, name: `${draft.name}/${only.name}` };
  }
  return { kind: "directory", name: draft.name, path: draft.path, children };
};

export const buildTree = (
  files: readonly FileStats[],
  keep: ReadonlySet<string>,
  population: readonly FileStats[] = files,
): DirectoryNode => {
  const root = draftDirectory("", "");
  for (const file of files) {
    insertFile(root, file);
  }
  const totalLoc = population.reduce((sum, file) => sum + file.loc, 0);
  const smallerThan =
    population.length > AGGREGATION_FILE_THRESHOLD
      ? totalLoc * SMALL_FILE_LOC_SHARE
      : 0;
  return finish(root, { smallerThan, keep });
};
