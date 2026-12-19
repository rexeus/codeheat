import {
  FIXTURE_DIRECTORIES,
  isTestFile,
  MIRRORED_TEST_DIRECTORIES,
} from "../coupling/pair.js";
import { isContractFile } from "../universe/contract-files.js";

const SUPPORT_DIRECTORIES: ReadonlySet<string> = new Set([
  "testing",
  "test-utils",
  "test-helpers",
  "__mocks__",
  "mocks",
  "__snapshots__",
]);

const TEST_DIRECTORY_NAMES = new Set([
  ...MIRRORED_TEST_DIRECTORIES,
  ...FIXTURE_DIRECTORIES,
  ...SUPPORT_DIRECTORIES,
]);

export const isTestDirectoryName = (name: string): boolean =>
  TEST_DIRECTORY_NAMES.has(name);

export const isTestPath = (path: string): boolean =>
  !isContractFile(path) &&
  (isTestFile(path) ||
    path
      .split("/")
      .slice(0, -1)
      .some((directory) => isTestDirectoryName(directory)));
