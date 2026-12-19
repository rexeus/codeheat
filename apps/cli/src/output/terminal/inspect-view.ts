import type { InspectResult, Module } from "@codeheat/engine";

import { escapeForTerminal } from "../escape.js";
import { partnerName } from "./contract-view.js";
import { copyFamilyLine } from "./copies-view.js";
import { describeDepth } from "./depth-view.js";
import { fileEntryPointLines } from "./entry-points-view.js";
import { day, percent, twoDecimals } from "./format.js";
import { heatLines } from "./over-time-view.js";
import { radiusClause } from "./spread-view.js";
import type { Style } from "./style.js";
import { plain, renderTable } from "./table.js";
import type { Cell } from "./table.js";
import { fileTerritoryLine } from "./territory-view.js";

type Entry = InspectResult["matches"][number];

const partnerMarker = (partner: Entry["partners"][number]): string => {
  if (partner.kind === "contract") {
    return " (contract)";
  }
  if (partner.testPair) {
    return " (test)";
  }
  const places = [
    ...(partner.crossesModule ? ["other module"] : []),
    ...(partner.distant ? ["distant"] : []),
  ];
  return places.length === 0 ? "" : ` (${places.join(", ")})`;
};

type PartnerImports = NonNullable<Entry["partners"][number]["imports"]>;

const IMPORT_LABELS: Readonly<Record<PartnerImports, string>> = {
  "file→partner": "imports",
  "partner→file": "imported by",
  both: "both",
  none: "hidden",
};

const importsCell = (
  { imports, testPair }: Entry["partners"][number],
  style: Style,
): Cell => {
  if (imports === null) {
    return plain("-");
  }
  if (imports === "none") {
    return testPair
      ? plain("none")
      : { text: IMPORT_LABELS[imports], paint: style.bold };
  }
  return plain(IMPORT_LABELS[imports]);
};

const partnerLines = (entry: Entry, style: Style): ReadonlyArray<string> =>
  entry.partners.length === 0
    ? ["No change coupling above the thresholds."]
    : renderTable(
        [
          { header: "co-change", align: "right" },
          { header: "shared", align: "right" },
          { header: "import", align: "left" },
          { header: "partner", align: "left" },
        ],
        entry.partners.map((partner) => [
          plain(percent(partner.probability)),
          plain(String(partner.sharedCommits)),
          importsCell(partner, style),
          plain(escapeForTerminal(partner.path) + partnerMarker(partner)),
        ]),
        style,
      );

const depthLine = (module: Module): ReadonlyArray<string> =>
  module.depth === null
    ? []
    : [
        `module ${escapeForTerminal(module.path)} depth: ${describeDepth(module.depth)}`,
      ];

const moduleLine = (module: Module | undefined): ReadonlyArray<string> => {
  if (module === undefined) {
    return [];
  }
  const name = `module ${escapeForTerminal(module.path)}`;
  if (module.cohesion === null) {
    return [`${name}: no counted changes`, ...depthLine(module)];
  }
  const [partner] = module.partners;
  const partnerNote =
    partner === undefined
      ? ""
      : `, most often with ${partnerName(partner)} (${partner.sharedCommits})`;
  return [
    `${name}: ${percent(module.cohesion)} of ${module.commits} changes stay inside${radiusClause(module)}${partnerNote}`,
    ...depthLine(module),
  ];
};

const entryLines = (
  entry: Entry,
  places: Pick<InspectResult, "modules" | "territories">,
  style: Style,
): ReadonlyArray<string> => [
  style.bold(escapeForTerminal(entry.path)),
  `rank #${entry.rank} of ${entry.of}, score ${entry.score.toFixed(2)}`,
  `${entry.revisions} revisions, ${entry.breadth} co-changed files, +${entry.linesAdded} -${entry.linesDeleted} lines, ${entry.loc} loc`,
  `indentation complexity ${entry.complexity.total} (mean ${twoDecimals(entry.complexity.mean)}, max ${entry.complexity.max})`,
  ...heatLines(entry),
  ...fileEntryPointLines(entry.entryPoints, places.territories),
  ...moduleLine(places.modules.find(({ path }) => path === entry.module)),
  ...fileTerritoryLine(places.territories, entry.territory),
  ...entry.reasons.map((reason) => `- ${escapeForTerminal(reason)}`),
  ...copyFamilyLine(entry.path, entry.copyFamily),
  "",
  style.bold("Changes together with"),
  ...partnerLines(entry, style),
];

export const renderInspect = (result: InspectResult, style: Style): string =>
  [
    style.dim(`${day(result.window.since)} to ${day(result.window.until)}`),
    ...result.matches.flatMap((entry) => [
      "",
      ...entryLines(entry, result, style),
    ]),
  ].join("\n");
