import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * @param {string} json
 * @param {string} field
 * @returns {unknown}
 */
export const fieldOf = (json, field) => {
  /** @type {unknown} */
  const value = JSON.parse(json);
  return typeof value === "object" && value !== null && field in value
    ? Object.getOwnPropertyDescriptor(value, field)?.value
    : undefined;
};

/**
 * @param {string} tarball
 * @param {string} file
 */
const readPacked = (tarball, file) =>
  execFileSync("tar", ["-xOzf", tarball, file], { encoding: "utf8" });

/** @param {string} packedManifest */
const expectPinnedParserOnly = (packedManifest) => {
  const dependencies = fieldOf(packedManifest, "dependencies");
  const found =
    typeof dependencies === "object" && dependencies !== null
      ? JSON.stringify(dependencies)
      : "none";
  if (!/^\{"oxc-parser":"\d+\.\d+\.\d+"\}$/u.test(found)) {
    throw new Error(
      `The packed manifest must declare exactly one runtime dependency, oxc-parser, pinned to an exact version; found: ${found}.`,
    );
  }
};

/**
 * @param {string} tarball
 * @param {string} repository
 */
export const expectBundledArtifact = (tarball, repository) => {
  const listing = execFileSync("tar", ["-tzf", tarball], { encoding: "utf8" });
  const files = listing.trim().split("\n").toSorted();
  const expected = new Set([
    "package/dist/codeheat.js",
    "package/package.json",
  ]);
  const unexpected = files.filter(
    (file) =>
      !expected.has(file) &&
      !/^package\/(README|LICENSE|CHANGELOG)/u.test(file),
  );
  const required = [
    "package/dist/codeheat.js",
    "package/LICENSE",
    "package/README.md",
  ];
  if (required.some((file) => !files.includes(file)) || unexpected.length > 0) {
    throw new Error(`Unexpected package contents:\n${files.join("\n")}`);
  }
  const relativeLinks = readPacked(tarball, "package/README.md").match(
    /\]\((?!https?:|#|mailto:)[^)\s]+\)/gu,
  );
  if (relativeLinks !== null) {
    throw new Error(
      `The packed README has relative links: ${relativeLinks.join(", ")}`,
    );
  }
  const license = readFileSync(join(repository, "LICENSE"), "utf8");
  if (readPacked(tarball, "package/LICENSE") !== license) {
    throw new Error("The packed LICENSE differs from the repository LICENSE.");
  }
  expectPinnedParserOnly(readPacked(tarball, "package/package.json"));
};
