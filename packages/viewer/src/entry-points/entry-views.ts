import type { FileStats, Report } from "@codeheat/engine";

import { distinctNameParts } from "../territories/distinct-names.js";
import { territoryName } from "../territories/territory-index.js";
import type {
  Territory,
  TerritoryIndex,
} from "../territories/territory-index.js";
import { statsOf } from "./evidence.js";
import type { EntryKind, EntryStat } from "./evidence.js";
import { subjectOf } from "./subject.js";

type EntryPoint = Report["entryPoints"][number];

const KIND_LABELS: Record<EntryKind, string> = {
  boundary: "Boundary",
  hotspot: "Hotspot",
  clique: "Clique",
  copies: "Copies",
  hub: "Hub",
  coupling: "Hidden coupling",
};

export const TOP_ENTRY_POINTS = 3;

export type EntryView = {
  readonly rank: number;
  readonly kind: EntryKind;
  readonly kindLabel: string;
  readonly name: string;
  readonly title: string;
  readonly codeHeatShare: number;
  readonly verdict: string;
  readonly moveLabel: string;
  readonly move: string;
  readonly stats: readonly EntryStat[];
};

const PATH_START = /^(?:\S*\/\S*|[\w@-]+(?:\.[\w-]+)+)(?=\s|$)/u;

const capitalized = (text: string): string =>
  PATH_START.test(text) ? text : text.slice(0, 1).toUpperCase() + text.slice(1);

const splitMove = (designMove: string): { label: string; rest: string } => {
  const cut = designMove.indexOf(": ");
  return cut === -1
    ? { label: "", rest: designMove }
    : {
        label: designMove.slice(0, cut),
        rest: capitalized(designMove.slice(cut + 2)),
      };
};

const territoriesOf = (
  ids: readonly string[],
  index: TerritoryIndex,
): Territory[] => [
  ...new Map(
    ids.flatMap((id) => {
      const visible = index.visibleOf(id);
      return visible === undefined ? [] : [[visible.id, visible] as const];
    }),
  ).values(),
];

const STAKES: Record<EntryKind, string> = {
  boundary: "codeHeatShare",
  clique: "codeHeatShare",
  hotspot: "chronicHeatShare",
  copies: "heatShare",
  hub: "heatShare",
  coupling: "heatShare",
};

const codeHeatOf = ({ test, changes, loc, complexity }: FileStats): number =>
  test ? 0 : changes * (loc + complexity.total);

const sumOf = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0);

const viewOf = (
  entry: EntryPoint,
  index: TerritoryIndex,
  shortName: (territory: Territory) => string,
): EntryView => {
  const territories = territoriesOf(entry.territories, index);
  const [primary] = entry.findings;
  const move = splitMove(entry.designMove);
  const subject = subjectOf(entry.kind, entry.files);
  return {
    rank: entry.rank,
    kind: entry.kind,
    kindLabel: KIND_LABELS[entry.kind],
    name:
      subject === ""
        ? territories.map((each) => shortName(each)).join(" + ")
        : subject,
    title:
      subject === ""
        ? territories.map((each) => territoryName(each)).join(" + ")
        : entry.files.join(", "),
    codeHeatShare: entry.evidence[STAKES[entry.kind]] ?? 0,
    verdict: entry.verdict,
    moveLabel: move.label === "" ? KIND_LABELS[entry.kind] : move.label,
    move: move.rest,
    stats: statsOf(entry.kind, primary?.evidence ?? entry.evidence),
  };
};

export const entryViewsOf = (
  report: Report,
  index: TerritoryIndex,
): EntryView[] => {
  const parts = distinctNameParts(index.recommended);
  return report.entryPoints.map((entry) =>
    viewOf(entry, index, (territory) => parts(territory).base),
  );
};

export const topEntriesCodeHeat = (
  report: Report,
  index: TerritoryIndex,
): number | null => {
  const top = report.entryPoints.slice(0, TOP_ENTRY_POINTS);
  if (top.length === 0) {
    return null;
  }
  const held = new Set(
    territoriesOf(
      top.flatMap(({ territories }) => territories),
      index,
    ).map(({ id }) => id),
  );
  const total = sumOf(report.files.map((file) => codeHeatOf(file)));
  const inTop = sumOf(
    report.files
      .filter(({ territory }) => held.has(index.visibleOf(territory)?.id ?? ""))
      .map((file) => codeHeatOf(file)),
  );
  return total === 0 ? 0 : inTop / total;
};

export const noEntriesNote = ({ territories, window }: Report): string => {
  if (territories.nodes.length === 0) {
    return "This report has no territories or entry points; analyze again with a current codeheat to see where to start.";
  }
  if (window.realCommits === 0) {
    return "No counted changes in this window, so there is nothing to rank; try a longer window with --since.";
  }
  return "Nothing stands out: no place has enough evidence to rank.";
};
