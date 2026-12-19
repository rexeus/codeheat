import type { InspectResult, Report } from "@codeheat/engine";

import { escapeForTerminal } from "../escape.js";
import { percent } from "./format.js";
import type { Style } from "./style.js";
import { plain, renderTable } from "./table.js";

type Family = Report["copyFamilies"][number];

const TOP_FAMILIES = 5;
const SHOWN_FILES = 3;

const similarityNote = ({ min, max }: Family["similarity"]): string =>
  percent(min) === percent(max)
    ? percent(max)
    : `${percent(min).slice(0, -1)}-${percent(max)}`;

const pathNote = (files: ReadonlyArray<string>): string => {
  const shown = files
    .slice(0, SHOWN_FILES)
    .map((file) => escapeForTerminal(file));
  const hidden = files.length - shown.length;
  return hidden > 0 ? `${shown.join(", ")} +${hidden} more` : shown.join(", ");
};

const familyRows = (
  families: ReadonlyArray<Family>,
  style: Style,
): ReadonlyArray<string> => [
  ...renderTable(
    [
      { header: "copies", align: "right" },
      { header: "similar", align: "right" },
      { header: "shared", align: "right" },
      { header: "all", align: "right" },
      { header: "files", align: "left" },
    ],
    families
      .slice(0, TOP_FAMILIES)
      .map((family) => [
        plain(String(family.files.length)),
        plain(similarityNote(family.similarity)),
        plain(String(family.sharedChanges)),
        plain(String(family.changesToAll)),
        plain(pathNote(family.files)),
      ]),
    style,
  ),
  style.dim(
    "shared: changes that touched two or more copies; all: changes that touched every copy",
  ),
];

export const copyLines = (
  report: Report,
  style: Style,
): ReadonlyArray<string> => {
  const production = report.copyFamilies.filter(({ testOnly }) => !testOnly);
  const leftOut = report.copyFamilies.length - production.length;
  return [
    ...(production.length === 0 ? [] : familyRows(production, style)),
    ...(leftOut === 0
      ? []
      : [
          style.dim(
            `${leftOut === 1 ? "1 family" : `${leftOut} families`} of test code only left out; see copyFamilies in --json`,
          ),
        ]),
  ];
};

export const copyFamilyLine = (
  path: string,
  family: InspectResult["matches"][number]["copyFamily"],
): ReadonlyArray<string> => {
  if (family === null) {
    return [];
  }
  const copies = family.files.filter((file) => file !== path);
  const count = copies.length === 1 ? "1 copy" : `${copies.length} copies`;
  const touched =
    family.files.length === 2
      ? `${family.sharedChanges} changes touched both`
      : `${family.sharedChanges} changes touched at least two of the ${family.files.length} files, ${family.changesToAll} touched all of them`;
  return [
    `changes with its ${count}: ${copies.map((file) => escapeForTerminal(file)).join(", ")} (${touched})`,
  ];
};
