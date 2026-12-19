import type { Module, Report } from "@codeheat/engine";

import { escapeForTerminal } from "../escape.js";
import { percent } from "./format.js";
import type { Style } from "./style.js";
import { plain, renderTable } from "./table.js";

const TOP_MODULES = 5;
const SHOWN_ENTRY_POINTS = 2;

const entryPointNote = (entryPoints: ReadonlyArray<string>): string => {
  const shown = entryPoints
    .slice(0, SHOWN_ENTRY_POINTS)
    .map((entry) => escapeForTerminal(entry));
  const hidden = entryPoints.length - shown.length;
  return hidden > 0 ? `${shown.join(", ")} +${hidden} more` : shown.join(", ");
};

const leakageLines = (
  modules: ReadonlyArray<Module>,
  style: Style,
): ReadonlyArray<string> =>
  renderTable(
    [
      { header: "leakage", align: "right" },
      { header: "changes", align: "right" },
      { header: "module", align: "left" },
      { header: "entry points", align: "left" },
    ],
    modules.map((module) => [
      plain(percent(module.leakage ?? 0)),
      plain(String(module.implementationCommits)),
      plain(escapeForTerminal(module.path)),
      plain(entryPointNote(module.entryPoints)),
    ]),
    style,
  );

const leakyModules = (report: Report): ReadonlyArray<Module> =>
  report.modules
    .filter((module) => module.leakyInterface)
    .slice(0, TOP_MODULES);

export const leakySection = (
  report: Report,
  style: Style,
): ReadonlyArray<string> => {
  const leaky = leakyModules(report);
  return [
    style.bold("Leaky interfaces"),
    ...(leaky.length > 0
      ? leakageLines(leaky, style)
      : ["No module has a leaky interface."]),
    "",
  ];
};
