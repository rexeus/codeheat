const TEST_SUFFIXES = [".test", ".spec", "_test", "_spec"];

export const MIRRORED_TEST_DIRECTORIES: ReadonlySet<string> = new Set([
  "test",
  "tests",
  "__tests__",
  "spec",
  "specs",
  "e2e",
]);

export const FIXTURE_DIRECTORIES: ReadonlySet<string> = new Set([
  "fixtures",
  "__fixtures__",
]);

const SOURCE_ROOTS = ["src", "lib", undefined] as const;

const directoriesOf = (path: string): ReadonlyArray<string> =>
  path.split("/").slice(0, -1);

const stemOf = (path: string): string => {
  const extensionStart = path.lastIndexOf(".");
  return extensionStart > path.lastIndexOf("/") + 1
    ? path.slice(0, extensionStart)
    : path;
};

export const directoryDistance = (a: string, b: string): number => {
  const from = directoriesOf(a);
  const to = directoriesOf(b);
  let shared = 0;
  while (shared < from.length && from[shared] === to[shared]) {
    shared += 1;
  }
  return from.length - shared + (to.length - shared);
};

export const isTestFile = (path: string): boolean => {
  const stem = stemOf(path);
  return TEST_SUFFIXES.some((suffix) => stem.endsWith(suffix));
};

const withoutTestSuffix = (stem: string): string | undefined => {
  const suffix = TEST_SUFFIXES.find((candidate) => stem.endsWith(candidate));
  const name = suffix === undefined ? "" : stem.slice(0, -suffix.length);
  return name === "" || name.endsWith("/") ? undefined : name;
};

const isSideBySide = (a: string, b: string): boolean => {
  const stemA = stemOf(a);
  const stemB = stemOf(b);
  return TEST_SUFFIXES.some(
    (suffix) => stemA + suffix === stemB || stemB + suffix === stemA,
  );
};

const mirroredStems = (test: string): ReadonlyArray<string> => {
  const name = withoutTestSuffix(stemOf(test));
  if (name === undefined) {
    return [];
  }
  const parts = name.split("/");
  if (parts.slice(0, -1).some((part) => FIXTURE_DIRECTORIES.has(part))) {
    return [];
  }
  return parts.flatMap((part, index) =>
    index < parts.length - 1 && MIRRORED_TEST_DIRECTORIES.has(part)
      ? SOURCE_ROOTS.map((root) =>
          [
            ...parts.slice(0, index),
            ...(root === undefined ? [] : [root]),
            ...parts.slice(index + 1),
          ].join("/"),
        )
      : [],
  );
};

const mirrors = (test: string, source: string): boolean =>
  mirroredStems(test).includes(stemOf(source));

export const testedStems = (test: string): ReadonlyArray<string> => {
  const name = withoutTestSuffix(stemOf(test));
  return name === undefined ? [] : [name, ...mirroredStems(test)];
};

export const isTestPair = (a: string, b: string): boolean =>
  isSideBySide(a, b) || mirrors(a, b) || mirrors(b, a);
