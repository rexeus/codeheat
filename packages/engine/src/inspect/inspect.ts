import { Order } from "effect";

import { groupByPath, partnersOf } from "../coupling/partners.js";
import { entryPointsOfFiles } from "../entry-points/entry-points-of.js";
import type { CopyFamily } from "../report/copy-family.js";
import type { EntryPoint } from "../report/entry-point.js";
import type { InspectResult } from "../report/inspect-result.js";
import type { Coupling, FileStats, Report } from "../report/report.js";
import { matchesAny } from "../universe/globs.js";

const MAX_PARTNERS = 10;

type Entry = InspectResult["matches"][number];

type Standing = {
  readonly universeSize: number;
  readonly couplings: ReadonlyArray<Coupling>;
  readonly families: ReadonlyArray<CopyFamily>;
  readonly entryPoints: ReadonlyArray<EntryPoint>;
};

const toEntry = (
  file: FileStats,
  { universeSize, couplings, families, entryPoints }: Standing,
): Entry => ({
  ...file,
  of: universeSize,
  partners: partnersOf(file.path, file.changes, couplings).slice(
    0,
    MAX_PARTNERS,
  ),
  copyFamily: families.find(({ files }) => files.includes(file.path)) ?? null,
  entryPoints,
});

type Nodes = Report["territories"]["nodes"];

const ancestorsOfTests = (
  byId: ReadonlyMap<string, Nodes[number]>,
  id: string,
): ReadonlyArray<string> => {
  const chain: Array<string> = [];
  let at = byId.get(id)?.kind === "tests" ? byId.get(id)?.parent : undefined;
  while (at !== undefined && at !== null) {
    chain.push(at);
    at = byId.get(at)?.fit === null ? byId.get(at)?.parent : undefined;
  }
  return chain;
};

const focusedTerritoriesOf = (
  nodes: Nodes,
  ids: ReadonlyArray<string>,
): ReadonlySet<string> => {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const focused = new Set([
    ...ids,
    ...ids.flatMap((id) => ancestorsOfTests(byId, id)),
  ]);
  for (const node of nodes) {
    const partner = focused.has(node.id) ? node.fit?.partner : undefined;
    if (partner !== undefined && partner !== null) {
      focused.add(partner.territory);
    }
  }
  return focused;
};

const namedByEntryPoints = (
  entryPoints: ReadonlyMap<string, ReadonlyArray<EntryPoint>>,
): ReadonlyArray<string> =>
  [...entryPoints.values()].flat().flatMap((entry) => {
    const ids = [entry.territories];
    for (const finding of entry.findings) {
      ids.push(finding.territories);
    }
    return ids.flat();
  });

export const inspect = (
  report: Report,
  patterns: ReadonlyArray<string>,
): InspectResult => {
  const focused = new Set<string>();
  const contractFiles = new Set<string>();
  const unmatched: Array<string> = [];
  for (const pattern of patterns) {
    const matches = matchesAny([pattern]);
    const hits = report.files.filter((file) => matches(file.path));
    const contractHits = report.contracts.filter((file) => matches(file.path));
    if (hits.length === 0 && contractHits.length === 0) {
      unmatched.push(pattern);
    }
    for (const { path } of hits) {
      focused.add(path);
    }
    for (const { path } of contractHits) {
      contractFiles.add(path);
    }
  }
  const coupled = groupByPath(report.couplings);
  const matches = report.files
    .filter((file) => focused.has(file.path))
    .toSorted((a, b) => a.rank - b.rank);
  const focusedModules = new Set(matches.map((file) => file.module));
  const entryPoints = entryPointsOfFiles(
    matches,
    report.entryPoints,
    report.territories.nodes,
  );
  const focusedTerritories = new Set([
    ...focusedTerritoriesOf(
      report.territories.nodes,
      matches.map((file) => file.territory),
    ),
    ...namedByEntryPoints(entryPoints),
  ]);
  return {
    schemaVersion: 1,
    window: report.window,
    matches: matches.map((file) =>
      toEntry(file, {
        universeSize: report.totals.files,
        couplings: coupled.get(file.path) ?? [],
        families: report.copyFamilies,
        entryPoints: entryPoints.get(file.path) ?? [],
      }),
    ),
    modules: report.modules.filter(({ path }) => focusedModules.has(path)),
    territories: report.territories.nodes.filter(({ id }) =>
      focusedTerritories.has(id),
    ),
    contractFiles: [...contractFiles].toSorted((a, b) => Order.String(a, b)),
    unmatched,
  };
};
