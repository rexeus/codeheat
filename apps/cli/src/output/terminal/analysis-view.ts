import type { FileStats, Module, Report } from "@codeheat/engine";

import { escapeForTerminal } from "../escape.js";
import { changeLines } from "./changes-view.js";
import { partnerName, ubiquitousLines } from "./contract-view.js";
import { copyLines } from "./copies-view.js";
import { shallowestLines } from "./depth-view.js";
import {
  cliqueSection,
  couplingLines,
  distantSection,
} from "./distant-view.js";
import { entryPointLines } from "./entry-points-view.js";
import { percent } from "./format.js";
import { leakySection } from "./leakage-view.js";
import { overTimeSection } from "./over-time-view.js";
import { stabilitySections } from "./stability-view.js";
import type { Style } from "./style.js";
import { summaryLines } from "./summary-view.js";
import { plain, renderTable } from "./table.js";
import { territoryLines } from "./territory-view.js";

const TOP_HOTSPOTS = 10;
const TOP_MODULES = 5;
const BAR_WIDTH = 10;

const scoreBar = (score: number): string => {
  const filled = Math.round(score * BAR_WIDTH);
  return "█".repeat(filled) + "░".repeat(BAR_WIDTH - filled);
};

const hotspotLines = (
  files: ReadonlyArray<FileStats>,
  style: Style,
): ReadonlyArray<string> =>
  renderTable(
    [
      { header: "rank", align: "right" },
      { header: "score", align: "left" },
      { header: "revisions", align: "right" },
      { header: "complexity", align: "right" },
      { header: "path", align: "left" },
    ],
    files.slice(0, TOP_HOTSPOTS).map((file) => [
      plain(`#${file.rank}`),
      {
        text: `${scoreBar(file.score)} ${file.score.toFixed(2)}`,
        paint: (text) => style.heat(file.score, text),
      },
      plain(String(file.revisions)),
      plain(String(file.complexity.total)),
      plain(escapeForTerminal(file.path)),
    ]),
    style,
  );

const moduleLines = (
  modules: ReadonlyArray<Module>,
  style: Style,
): ReadonlyArray<string> =>
  renderTable(
    [
      { header: "cohesion", align: "right" },
      { header: "changes", align: "right" },
      { header: "module", align: "left" },
      { header: "changes most with", align: "left" },
    ],
    modules.map((module) => {
      const [partner] = module.partners;
      return [
        plain(percent(module.cohesion ?? 0)),
        plain(String(module.commits)),
        plain(escapeForTerminal(module.path)),
        plain(
          partner === undefined
            ? ""
            : `${partnerName(partner)} (${partner.sharedCommits})`,
        ),
      ];
    }),
    style,
  );

const rankedModules = (report: Report): ReadonlyArray<Module> =>
  report.modules
    .filter(
      (module) =>
        module.commits >= report.thresholds.minModuleCommits &&
        !module.testOnly,
    )
    .slice(0, TOP_MODULES);

export const renderAnalysis = (report: Report, style: Style): string => {
  const hotspots =
    report.files.length === 0
      ? ["No files in the analysis universe."]
      : hotspotLines(report.files, style);
  const couplings = couplingLines(
    report.couplings,
    report.files,
    report.contracts,
    style,
  );
  const copies = copyLines(report, style);
  const modules = rankedModules(report);
  const shallow = shallowestLines(report, style);
  return [
    ...summaryLines(report, style),
    ...territoryLines(report),
    "",
    ...entryPointLines(report, style),
    style.bold("Hotspots"),
    ...hotspots,
    "",
    ...overTimeSection(report, style),
    ...distantSection(report, style),
    ...cliqueSection(report, style),
    style.bold("Change coupling (test pairs and contract pairs excluded)"),
    ...(couplings.length > 1
      ? couplings
      : ["No change coupling above the thresholds."]),
    ...ubiquitousLines(report).map((line) => style.dim(line)),
    "",
    ...(copies.length === 0
      ? []
      : [
          style.bold("Copies (similar files that change in lockstep)"),
          ...copies,
          "",
        ]),
    style.bold("Least cohesive modules"),
    ...(modules.length > 0
      ? moduleLines(modules, style)
      : [
          `No module has ${report.thresholds.minModuleCommits} or more counted changes.`,
        ]),
    "",
    ...leakySection(report, style),
    ...(shallow.length === 0
      ? []
      : [style.bold("Shallowest modules"), ...shallow, ""]),
    ...stabilitySections(report, style),
    ...changeLines(report, style),
    style.dim("Use --html for the treemap or --json for the full report."),
  ].join("\n");
};
