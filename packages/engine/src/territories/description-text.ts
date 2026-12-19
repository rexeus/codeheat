import type { TerritoryFile } from "./node-measures.js";

const MAX_DESCRIPTION = 160;
const MAIN_FILES = 3;
const GENERIC_STEMS = new Set(["index", "main", "mod", "lib", "__init__"]);

const CONTROL = /[\p{Cc}\p{Zl}\p{Zp}]+/gu;
const FORMAT = /\p{Cf}+/gu;

export const tidy = (text: string): string => {
  const line = text
    .replaceAll(FORMAT, "")
    .replaceAll(CONTROL, " ")
    .replaceAll(/\s+/gu, " ")
    .trim();
  const characters = Array.from(line);
  if (characters.length <= MAX_DESCRIPTION) {
    return line;
  }
  const cut = characters.slice(0, MAX_DESCRIPTION - 1).join("");
  const word = cut.lastIndexOf(" ");
  return `${(word > MAX_DESCRIPTION / 2 ? cut.slice(0, word) : cut).trimEnd()}…`;
};

const stemOf = (path: string): string => {
  const parts = path.split("/");
  const name = parts.at(-1) ?? path;
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  return GENERIC_STEMS.has(stem) && parts.length > 1
    ? `${parts.at(-2)}/${stem}`
    : stem;
};

export const mainFiles = (
  members: ReadonlyArray<string>,
  files: ReadonlyMap<string, TerritoryFile>,
): string => {
  const known = members.flatMap((path) => files.get(path) ?? []);
  const code = known.filter((file) => !file.test);
  const stems = [
    ...new Set(
      (code.length > 0 ? code : known)
        .toSorted(
          (a, b) =>
            b.changes - a.changes ||
            b.loc - a.loc ||
            a.path.localeCompare(b.path),
        )
        .map(({ path }) => stemOf(path)),
    ),
  ].slice(0, MAIN_FILES);
  return stems.length === 0 ? "" : `main files: ${stems.join(", ")}`;
};
