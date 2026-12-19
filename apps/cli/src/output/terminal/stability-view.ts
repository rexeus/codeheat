import type { Report } from "@codeheat/engine";

import { escapeForTerminal } from "../escape.js";
import type { Style } from "./style.js";
import { plain, renderTable } from "./table.js";

const changes = (count: number): string =>
  `${count} ${count === 1 ? "change" : "changes"}`;

const TOP_INTERFACES = 5;
const TOP_DIRECTIONS = 3;

const interfaceTable = (
  report: Report,
  style: Style,
): ReadonlyArray<string> => [
  ...renderTable(
    [
      { header: "fan-in", align: "right" },
      { header: "changes", align: "right" },
      { header: "ripple", align: "right" },
      { header: "file", align: "left" },
    ],
    report.unstableInterfaces
      .slice(0, TOP_INTERFACES)
      .map((found) => [
        plain(String(found.fanIn)),
        plain(String(found.changes)),
        plain(String(found.changedDependents)),
        plain(escapeForTerminal(found.path)),
      ]),
    style,
  ),
  style.dim(
    "fan-in: files that import it; ripple: of those, files that changed in the same change",
  ),
];

const interfaceSection = (
  report: Report,
  style: Style,
): ReadonlyArray<string> =>
  report.unstableInterfaces.length === 0
    ? []
    : [
        style.bold(
          "Unstable interfaces (many files import them, and they keep changing)",
        ),
        ...interfaceTable(report, style),
        "",
      ];

const directionSection = (
  report: Report,
  style: Style,
): ReadonlyArray<string> => {
  if (report.dependencyDirection.length === 0) {
    return [];
  }
  const shown = report.dependencyDirection.slice(0, TOP_DIRECTIONS);
  const hidden = report.dependencyDirection.length - shown.length;
  return [
    style.bold(
      "Dependency direction (modules that rarely change import ones that change often)",
    ),
    ...shown.map(
      ({ from, to, importingFiles, changesTogether, fromCommits, toCommits }) =>
        `${escapeForTerminal(from)} (${changes(fromCommits)}) imports ${escapeForTerminal(to)} (${changes(toCommits)}) in ${importingFiles} ${importingFiles === 1 ? "file" : "files"}; changed together in ${changes(changesTogether)}`,
    ),
    ...(hidden > 0
      ? [`+${hidden} more; see dependencyDirection in --json`]
      : []),
    "",
  ];
};

export const stabilitySections = (
  report: Report,
  style: Style,
): ReadonlyArray<string> => [
  ...interfaceSection(report, style),
  ...directionSection(report, style),
];
