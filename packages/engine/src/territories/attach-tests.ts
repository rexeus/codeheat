import { testedStems } from "../coupling/pair.js";
import { isTestDirectoryName, isTestPath } from "../modules/test-path.js";

export type TestAttachment = {
  readonly units: ReadonlyArray<string>;
  readonly pairedWith: ReadonlyMap<string, string>;
  readonly placedIn: ReadonlyMap<string, string>;
};

const SOURCE_ROOTS = ["src", "lib", "main"];

const JVM_TEST_NAME = /^(.+?)(?:Tests?|IT|Spec)$/u;

const stemOf = (path: string): string => {
  const dot = path.lastIndexOf(".");
  return dot > path.lastIndexOf("/") + 1 ? path.slice(0, dot) : path;
};

const jvmStems = (test: string): ReadonlyArray<string> => {
  const parts = stemOf(test).split("/");
  const tested = JVM_TEST_NAME.exec(parts.at(-1) ?? "")?.[1];
  const at = parts.findIndex(
    (part, index) => part === "src" && parts[index + 1] === "test",
  );
  return tested === undefined || at < 0
    ? []
    : [
        [
          ...parts.slice(0, at),
          "src",
          "main",
          ...parts.slice(at + 2, -1),
          tested,
        ].join("/"),
      ];
};

const stemsOf = (test: string): ReadonlyArray<string> => {
  const direct = testedStems(test);
  return direct.length > 0 ? direct : jvmStems(test);
};

const depthOf = (directory: string): number =>
  directory === "" ? 0 : directory.split("/").length;

const join = (...parts: ReadonlyArray<string>): string =>
  parts.filter((part) => part !== "").join("/");

const directoriesWithCode = (
  sources: ReadonlyArray<string>,
): ReadonlySet<string> => {
  const directories = new Set<string>(sources.length > 0 ? [""] : []);
  for (const source of sources) {
    const parts = source.split("/").slice(0, -1);
    for (let length = 1; length <= parts.length; length += 1) {
      directories.add(parts.slice(0, length).join("/"));
    }
  }
  return directories;
};

const deepestWithCode = (
  directory: string,
  floor: string,
  withCode: ReadonlySet<string>,
): string | undefined => {
  const parts = directory.split("/").filter((part) => part !== "");
  const floorDepth = floor === "" ? 0 : floor.split("/").length;
  for (let length = parts.length; length >= floorDepth; length -= 1) {
    const candidate = parts.slice(0, length).join("/");
    if (withCode.has(candidate)) {
      return candidate;
    }
  }
  return undefined;
};

const homeOf = (
  test: string,
  withCode: ReadonlySet<string>,
): string | undefined => {
  const parts = test.split("/");
  const directories = parts.slice(0, -1);
  const at = directories.findIndex((name) => isTestDirectoryName(name));
  if (at < 0) {
    const own = directories.join("/");
    return own === "" ? undefined : deepestWithCode(own, own, withCode);
  }
  const parent = directories.slice(0, at).join("/");
  const mirrored = directories.slice(at + 1);
  const candidates = [
    ...SOURCE_ROOTS.map((root) => join(parent, root, ...mirrored)),
    ...(parent === "" ? [] : [join(parent, ...mirrored)]),
  ];
  const homes = candidates
    .flatMap((candidate) => deepestWithCode(candidate, parent, withCode) ?? [])
    .filter((home) => home !== "" || parent !== "");
  return homes.toSorted((a, b) => depthOf(b) - depthOf(a))[0];
};

export const attachTests = (paths: ReadonlyArray<string>): TestAttachment => {
  const sources = paths.filter((path) => !isTestPath(path));
  const bySourceStem = new Map<string, string>();
  for (const source of sources) {
    const stem = stemOf(source);
    if (!bySourceStem.has(stem)) {
      bySourceStem.set(stem, source);
    }
  }
  const withCode = directoriesWithCode(sources);
  const units = [...sources];
  const pairedWith = new Map<string, string>();
  const placedIn = new Map<string, string>();
  for (const test of paths.filter((path) => isTestPath(path))) {
    const source = stemsOf(test)
      .map((stem) => bySourceStem.get(stem))
      .find((found) => found !== undefined);
    const home = source === undefined ? homeOf(test, withCode) : undefined;
    if (source !== undefined) {
      pairedWith.set(test, source);
    } else if (home === undefined) {
      units.push(test);
    } else {
      placedIn.set(test, home);
    }
  }
  return { units: units.toSorted(), pairedWith, placedIn };
};
