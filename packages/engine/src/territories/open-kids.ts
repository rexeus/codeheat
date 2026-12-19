import { folderPart } from "./folders.js";
import type { FolderCut } from "./folders.js";
import type { Together } from "./keep-together.js";
import type { Part } from "./part.js";

const FANOUT = 8;

export type Weight = readonly [number, number, number];

const heavier = (a: Weight, b: Weight): number =>
  b[0] - a[0] || b[1] - a[1] || b[2] - a[2];

export type Cut = {
  readonly cut: FolderCut;
  readonly packages: ReadonlySet<string>;
};

const foldersOf = (
  paths: ReadonlyArray<string>,
  { cut, packages }: Cut,
): ReadonlyArray<Part> =>
  paths.map((path) => folderPart(path, cut.big.get(path) ?? [], packages));

const groupPart = (paths: ReadonlyArray<string>, context: Cut): Part => {
  const members = foldersOf(paths, context);
  return {
    kind: "group",
    path: members.map((member) => member.path).join(" + "),
    files: members.flatMap((member) => member.files),
    members,
    base: context.cut.base,
    rest: [],
  };
};

const bucketPart = (paths: ReadonlyArray<string>, context: Cut): Part => {
  const { cut } = context;
  const members = foldersOf(paths, context);
  return {
    kind: "more",
    path: cut.base,
    files: [...members.flatMap((member) => member.files), ...cut.rest],
    members,
    base: cut.base,
    rest: cut.rest,
  };
};

const looseFiles = (directory: string, files: ReadonlyArray<string>): Part => ({
  kind: "other",
  path: directory,
  files,
  members: [],
  base: directory,
  rest: [],
});

const leftover = ({ cut }: Cut, restInBucket: boolean): ReadonlyArray<Part> => [
  ...(restInBucket || cut.rest.length === 0
    ? []
    : [looseFiles(cut.base, cut.rest)]),
  ...cut.outer.map(({ directory, files }) => looseFiles(directory, files)),
];

const roleOf = ({ kind }: Part): number => {
  if (kind === "folder" || kind === "group") {
    return 0;
  }
  return kind === "tests" ? 1 : 2;
};

export const openKids = (
  groups: ReadonlyArray<Together>,
  context: Cut,
  weigh: (folders: ReadonlyArray<string>) => Weight,
): ReadonlyArray<Part> => {
  const { cut } = context;
  const ranked = groups
    .map(({ folders }) => ({ folders, weight: weigh(folders) }))
    .toSorted((a, b) => heavier(a.weight, b.weight))
    .map(({ folders }) => folders);
  const crowded = ranked.length > FANOUT;
  const opened = (crowded ? ranked.slice(0, FANOUT - 1) : ranked).map(
    (paths) => {
      const [only] = paths;
      return paths.length === 1 && only !== undefined
        ? folderPart(only, cut.big.get(only) ?? [], context.packages)
        : groupPart(paths, context);
    },
  );
  const bucket = crowded
    ? [bucketPart(ranked.slice(FANOUT - 1).flat(), context)]
    : [];
  return [...opened, ...bucket, ...leftover(context, crowded)].toSorted(
    (a, b) => roleOf(a) - roleOf(b),
  );
};
