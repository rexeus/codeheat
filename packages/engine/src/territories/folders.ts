import { isTestPath } from "../modules/test-path.js";
import type { Part } from "./part.js";

export const MIN_CHILD = 3;

export type FolderCut = {
  readonly base: string;
  readonly big: ReadonlyMap<string, ReadonlyArray<string>>;
  readonly rest: ReadonlyArray<string>;
  readonly outer: ReadonlyArray<{
    readonly directory: string;
    readonly files: ReadonlyArray<string>;
  }>;
};

export const ancestorDirectories = (file: string): ReadonlyArray<string> => {
  const parts = file.split("/").slice(0, -1);
  return Array.from({ length: parts.length + 1 }, (_, length) =>
    parts.slice(0, length).join("/"),
  );
};

const below = (directory: string, file: string): string =>
  directory === "" ? file : file.slice(directory.length + 1);

const headOf = (relative: string): string =>
  relative.slice(0, relative.indexOf("/"));

const join = (directory: string, name: string): string =>
  directory === "" ? name : `${directory}/${name}`;

const descend = (
  directory: string,
  files: ReadonlyArray<string>,
  packages: ReadonlySet<string>,
): string => {
  const relatives = files.map((file) => below(directory, file));
  const heads = new Set(
    relatives.filter((name) => name.includes("/")).map((name) => headOf(name)),
  );
  const [head] = heads;
  if (
    heads.size !== 1 ||
    head === undefined ||
    relatives.some((name) => !name.includes("/"))
  ) {
    return directory;
  }
  const next = join(directory, head);
  return packages.has(next) ? next : descend(next, files, packages);
};

type IsHot = (folder: string, files: ReadonlyArray<string>) => boolean;

const groupByFolder = (
  base: string,
  files: ReadonlyArray<string>,
  isHot: IsHot,
): Pick<FolderCut, "big" | "rest"> => {
  const grouped = new Map<string, Array<string>>();
  const rest: Array<string> = [];
  for (const file of files) {
    const relative = below(base, file);
    if (relative.includes("/")) {
      const folder = join(base, headOf(relative));
      const inside = grouped.get(folder) ?? [];
      inside.push(file);
      grouped.set(folder, inside);
    } else {
      rest.push(file);
    }
  }
  const big = new Map<string, ReadonlyArray<string>>();
  for (const [folder, inside] of grouped) {
    if (inside.length >= MIN_CHILD || isHot(folder, inside)) {
      big.set(folder, inside);
    } else {
      rest.push(...inside);
    }
  }
  return { big, rest };
};

export type CutOptions = {
  readonly packages: ReadonlySet<string>;
  readonly isHot: IsHot;
  readonly passThrough: boolean;
};

export const cutByFolders = (
  directory: string,
  files: ReadonlyArray<string>,
  options: CutOptions,
): FolderCut => {
  const { packages, isHot, passThrough } = options;
  const base = descend(directory, files, packages);
  const cut = { base, ...groupByFolder(base, files, isHot), outer: [] };
  const [only] = cut.big;
  if (
    !passThrough ||
    cut.big.size !== 1 ||
    only === undefined ||
    packages.has(only[0])
  ) {
    return cut;
  }
  const deeper = cutByFolders(only[0], only[1], options);
  return {
    ...deeper,
    outer: [
      ...deeper.outer,
      ...(cut.rest.length === 0
        ? []
        : [{ directory: cut.base, files: cut.rest }]),
    ],
  };
};

export const folderPart = (
  path: string,
  files: ReadonlyArray<string>,
  packages: ReadonlySet<string>,
): Part => ({
  kind: files.every((file) => isTestPath(file)) ? "tests" : "folder",
  cut: path,
  path:
    path === "" || packages.has(path) ? path : descend(path, files, packages),
  files,
  members: [],
  base: "",
  rest: [],
});

export const rootPart = (
  files: ReadonlyArray<string>,
  packages: ReadonlySet<string>,
): Part => {
  const top = descend("", files, packages);
  return {
    ...folderPart(packages.has(top) ? top : "", files, packages),
    cut: "",
  };
};
