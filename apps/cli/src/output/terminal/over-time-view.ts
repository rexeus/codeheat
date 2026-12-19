import type { FileStats, Module, Report } from "@codeheat/engine";

import { escapeForTerminal } from "../escape.js";
import { month, percent } from "./format.js";
import type { Style } from "./style.js";

const TOP_ERODING_MODULES = 3;
const TOP_CHRONIC_HOTSPOTS = 3;
const MS_PER_MONTH = 30.4375 * 24 * 60 * 60 * 1000;
const QUARTER_MONTHS = { min: 2.5, max: 3.5 };

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

const windowNoun = (series: Report["series"], count: number): string => {
  const [first] = series;
  const months =
    first === undefined
      ? 3
      : (Date.parse(first.until) - Date.parse(first.since)) / MS_PER_MONTH;
  return months >= QUARTER_MONTHS.min && months <= QUARTER_MONTHS.max
    ? plural(count, "quarter", "quarters")
    : plural(
        count,
        `${Math.round(months)}-month window`,
        `${Math.round(months)}-month windows`,
      );
};

const share = (value: number): string =>
  percent(Math.min(1, Math.max(0, value)));

const verdictLine = (report: Report): string | undefined => {
  const { erosion, series, thresholds } = report;
  if (erosion === null) {
    return undefined;
  }
  const active = windowNoun(series, erosion.windows);
  const line = erosion.locality;
  const period = `the active period of ${active}`;
  const quiet =
    erosion.inactiveSince === null
      ? ""
      : ` (quiet since ${month(erosion.inactiveSince)}: fewer than ${thresholds.minWindowChanges} changes a window)`;
  if (erosion.verdict === "unknown") {
    return `No verdict yet: ${plural(erosion.windows, "window has", "windows have")} at least ${thresholds.minWindowChanges} changes, and a trend needs ${thresholds.minTrendWindows}${quiet}.`;
  }
  if (line === null) {
    return undefined;
  }
  const verdict = {
    eroding: `Eroding: changes that stay in one module fell from ${share(line.from)} to ${share(line.to)} over ${period}`,
    improving: `Improving: changes that stay in one module rose from ${share(line.from)} to ${share(line.to)} over ${period}`,
    holding: `Holding: no lasting change in the share of changes that stay in one module (${share(line.from)} to ${share(line.to)}) over ${period}`,
  }[erosion.verdict];
  return `${verdict}${quiet}.`;
};

const erodingModules = ({
  modules,
}: Report): ReadonlyArray<
  Module & { erosion: NonNullable<Module["erosion"]> }
> =>
  modules
    .flatMap((module) =>
      module.erosion !== null &&
      module.erosion.recent &&
      module.erosion.verdict === "eroding"
        ? [{ ...module, erosion: module.erosion }]
        : [],
    )
    .toSorted(
      (a, b) =>
        b.erosion.from - b.erosion.to - (a.erosion.from - a.erosion.to) ||
        a.path.localeCompare(b.path),
    )
    .slice(0, TOP_ERODING_MODULES);

const erodingLines = (report: Report): ReadonlyArray<string> =>
  erodingModules(report).map(
    ({ path, erosion }) =>
      `  ${escapeForTerminal(path)}: cohesion ${share(erosion.from)} to ${share(erosion.to)} over ${windowNoun(report.series, erosion.windows)}`,
  );

const filesWithHeat = (
  files: ReadonlyArray<FileStats>,
  kind: "chronic" | "acute",
) => files.filter((file) => file.heat?.kind === kind);

const hotspotLines = (report: Report): ReadonlyArray<string> => {
  const chronic = filesWithHeat(report.files, "chronic");
  const acute = filesWithHeat(report.files, "acute");
  if (chronic.length + acute.length === 0) {
    return [];
  }
  return [
    `Hotspots by age: ${plural(chronic.length, "chronic file", "chronic files")} (hot in at least half of its windows, so a design problem) and ${plural(acute.length, "acute file", "acute files")} (hot only lately, so current work).`,
    ...chronic
      .slice(0, TOP_CHRONIC_HOTSPOTS)
      .map(
        (file) =>
          `  #${file.rank} ${escapeForTerminal(file.path)}: hot in ${file.heat?.hotWindows ?? 0} of ${file.heat?.windows ?? 0} windows`,
      ),
  ];
};

const fixLines = ({
  fixDensity,
  modules,
  thresholds,
}: Report): ReadonlyArray<string> => {
  if (fixDensity.changes === 0) {
    return [];
  }
  if (!fixDensity.known || fixDensity.share === null) {
    return [
      `Fixes: unknown, as only ${percent(fixDensity.conventional)} of the commit subjects match a fix rule or a Conventional Commits type.`,
    ];
  }
  const [worst] = modules
    .filter(
      ({ fixDensity: fixes, commits }) =>
        fixes !== null && commits >= thresholds.minModuleCommits,
    )
    .toSorted(
      (a, b) =>
        (b.fixDensity?.share ?? 0) - (a.fixDensity?.share ?? 0) ||
        a.path.localeCompare(b.path),
    );
  const worstFixes = worst?.fixDensity;
  const where =
    worst === undefined ||
    worstFixes === undefined ||
    worstFixes === null ||
    worstFixes.fixes === 0
      ? ""
      : `; most in ${escapeForTerminal(worst.path)} (${percent(worstFixes.share)}, ${worstFixes.spanning} of its ${plural(worstFixes.fixes, "fix", "fixes")} also touched another module)`;
  return [
    `Fixes: ${percent(fixDensity.share)} of ${plural(fixDensity.changes, "change", "changes")} fix something${where}.`,
  ];
};

export const overTimeSection = (
  report: Report,
  style: Style,
): ReadonlyArray<string> => {
  const lines = [
    verdictLine(report) ?? [],
    erodingLines(report),
    hotspotLines(report),
    fixLines(report),
  ].flat();
  const span =
    report.seriesSince === null ? "" : ` (since ${month(report.seriesSince)})`;
  return lines.length === 0
    ? []
    : [style.bold(`Over time${span}`), ...lines, ""];
};

export const heatLines = ({
  heat,
}: Pick<FileStats, "heat">): ReadonlyArray<string> => {
  if (heat === null) {
    return [];
  }
  return heat.kind === "chronic"
    ? [
        `chronic hotspot: hot in ${heat.hotWindows} of ${heat.windows} windows, so a design problem rather than current work`,
      ]
    : [
        `acute hotspot: hot in ${heat.hotWindows} of ${heat.windows} windows, only lately, so current work`,
      ];
};
