const directoriesOf = (file: string): ReadonlyArray<string> =>
  file.split("/").slice(0, -1);

const depthOf = (file: string): number => directoriesOf(file).length;

const directoryAtDepth = (file: string, depth: number): string =>
  directoriesOf(file).slice(0, depth).join("/") || ".";

export const splitByDirectory = (
  files: ReadonlyArray<string>,
): ReadonlyMap<string, string> => {
  const deepest = Math.max(0, ...files.map((file) => depthOf(file)));
  const splitsAt = (depth: number): boolean =>
    new Set(
      files
        .filter((file) => depthOf(file) >= depth)
        .map((file) => directoryAtDepth(file, depth)),
    ).size >= 2;
  const depth =
    Array.from({ length: deepest }, (_, index) => index + 1).find((candidate) =>
      splitsAt(candidate),
    ) ?? 1;
  return new Map(files.map((file) => [file, directoryAtDepth(file, depth)]));
};
