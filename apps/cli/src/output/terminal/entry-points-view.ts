import type { Report } from "@codeheat/engine";

import { escapeForTerminal } from "../escape.js";
import { percent } from "./format.js";
import type { Style } from "./style.js";

type EntryPoint = Report["entryPoints"][number];
type Finding = EntryPoint["findings"][number];

const KIND_LABELS: Readonly<Record<EntryPoint["kind"], string>> = {
  boundary: "boundary",
  hotspot: "hotspot",
  clique: "unit",
  copies: "copies",
  hub: "hub",
  coupling: "coupling",
};

const counted = (count: number, noun: string): string =>
  `${count} ${count === 1 ? noun : `${noun}s`}`;

const subject = (
  entry: EntryPoint,
  pathOf: ReadonlyMap<string, string>,
): string => {
  const names =
    entry.files.length > 0
      ? entry.files
      : entry.territories.map((id) => pathOf.get(id) ?? id);
  return names
    .map((name) => escapeForTerminal(name))
    .join(entry.kind === "coupling" ? " <-> " : ", ");
};

const concerning = (
  finding: Finding,
  entry: EntryPoint,
  pathOf: ReadonlyMap<string, string>,
): string =>
  finding.territories.length === entry.territories.length &&
  finding.territories.every((id) => entry.territories.includes(id))
    ? ""
    : ` of ${finding.territories.map((id) => escapeForTerminal(pathOf.get(id) ?? id)).join(", ")}`;

const isPartOf = (finding: Finding, entry: EntryPoint): boolean =>
  entry.kind === "boundary" &&
  finding.kind === "boundary" &&
  finding.territories.length < entry.territories.length;

type Numbers = (name: string) => number;

const EVIDENCE_LINES: Readonly<
  Record<
    EntryPoint["kind"],
    (at: Numbers, evidence: EntryPoint["evidence"]) => string
  >
> = {
  boundary: (at, evidence) =>
    evidence["sharedChanges"] === undefined
      ? `${percent(at("codeHeatShare"))} of the code's heat; ${percent(at("containment"))} of its ${counted(at("changes"), "change")} stay inside${evidence["partnerShare"] === undefined ? "" : `, ${percent(at("partnerShare"))} also touch its closest partner`}`
      : `${percent(at("codeHeatShare"))} of the code's heat; ${percent(at("containment"))} of their ${counted(at("changes"), "change")} stay inside one of the two, ${counted(at("sharedChanges"), "change")} touched both`,
  hotspot: (at) =>
    `${percent(at("chronicHeatShare"))} of the code's heat sits in ${counted(at("chronicFiles"), "chronic hotspot")}`,
  clique: (at) =>
    `${percent(at("codeHeatShare"))} of the code's heat; ${counted(at("sharedChanges"), "change")} touched all ${at("territories")}, every pair shares at least ${percent(at("weakestShare"))}`,
  copies: (at) =>
    `${counted(at("files"), "file")}, at least ${percent(at("similarity"))} alike; ${counted(at("changesToAll"), "change")} touched every copy`,
  coupling: (at) =>
    `${counted(at("sharedChanges"), "change")} touched both, ${percent(at("degree"))} of the time either changes; no import links them`,
  hub: (at) =>
    `${counted(at("fanIn"), "file")} depend on it, ${at("changedDependents")} of them changed together with it; ${counted(at("changes"), "change")} touched it`,
};

const evidenceLine = ({
  kind,
  evidence,
}: Pick<Finding, "kind" | "evidence">): string =>
  EVIDENCE_LINES[kind]((name) => evidence[name] ?? 0, evidence);

export const entryPointLines = (
  { entryPoints, territories }: Pick<Report, "entryPoints" | "territories">,
  style: Style,
): ReadonlyArray<string> => {
  if (entryPoints.length === 0) {
    return [];
  }
  const pathOf = new Map(territories.nodes.map(({ id, path }) => [id, path]));
  const width = String(entryPoints.length).length;
  const indent = " ".repeat(width + 2);
  return [
    style.bold("Where to start"),
    ...entryPoints.flatMap((entry) => [
      `${String(entry.rank).padStart(width)}. ${style.bold(KIND_LABELS[entry.kind])}  ${subject(entry, pathOf)}`,
      `${indent}${escapeForTerminal(entry.verdict)}`,
      `${indent}${style.dim(evidenceLine(entry))}`,
      `${indent}${escapeForTerminal(entry.designMove)}`,
      ...entry.findings
        .slice(1)
        .flatMap((finding) => [
          `${indent}Also ${finding.kind}${concerning(finding, entry, pathOf)}: ${escapeForTerminal(finding.verdict)}`,
          `${indent}${style.dim(evidenceLine(finding))}`,
          `${indent}${escapeForTerminal(finding.designMove)}`,
        ]),
    ]),
    "",
  ];
};

export const fileEntryPointLines = (
  entryPoints: ReadonlyArray<EntryPoint>,
  territories: ReadonlyArray<{ readonly id: string; readonly path: string }>,
): ReadonlyArray<string> => {
  const pathOf = new Map(territories.map(({ id, path }) => [id, path]));
  return entryPoints.flatMap((entry) => [
    `entry point #${entry.rank} (${entry.kind}): ${escapeForTerminal(entry.verdict)}`,
    `  ${escapeForTerminal(entry.designMove)}`,
    ...entry.findings
      .slice(1)
      .flatMap((finding) =>
        isPartOf(finding, entry)
          ? []
          : [
              `  also ${finding.kind}${concerning(finding, entry, pathOf)}: ${escapeForTerminal(finding.verdict)}`,
              `  ${escapeForTerminal(finding.designMove)}`,
            ],
      ),
  ]);
};
