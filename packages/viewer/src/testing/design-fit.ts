import type { Report } from "@codeheat/engine";

import {
  entryPointOf,
  fileStats,
  reportOf,
  territoryFit,
  territoryNode,
} from "./reports.js";

type Territory = Report["territories"]["nodes"][number];

export type PartSpec = {
  readonly id: string;
  readonly path: string;
  readonly heat: number;
  readonly containment: number | null;
  readonly kind?: Territory["kind"];
  readonly description?: string;
  readonly changes?: number;
  readonly partner?: NonNullable<Territory["fit"]>["partner"];
  readonly standing?: "leaks" | "holds";
};

const sumOf = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0);

const verdictOfParts = (
  parts: readonly PartSpec[],
  verdict: Partial<Report["verdict"]> = {},
): Report["verdict"] => {
  const judged = parts
    .filter(({ standing }) => standing !== undefined)
    .toSorted((one, other) => other.heat - one.heat);
  const leaking = judged.filter(({ standing }) => standing === "leaks");
  return {
    level: "unknown",
    reason: "too-little-evidence",
    leakShare: sumOf(leaking.map(({ heat }) => heat)),
    coverage: sumOf(judged.map(({ heat }) => heat)),
    judged: judged.map(({ id }) => id),
    leaking: leaking.map(({ id }) => id),
    eroding: false,
    ...verdict,
  };
};

const REACHES_ELSEWHERE = {
  territory: "elsewhere",
  sharedChanges: 5,
  share: 0.25,
};

export const reportWithParts = (
  parts: readonly PartSpec[],
  {
    verdict,
    ...overrides
  }: Omit<Partial<Report>, "verdict"> & {
    readonly verdict?: Partial<Report["verdict"]>;
  } = {},
): Report => {
  const nodes = [
    territoryNode("root", ".", {
      children: parts.map(({ id }) => id),
      fit: null,
    }),
    ...parts.map(
      ({ id, path, heat, containment, kind, description, partner, changes }) =>
        territoryNode(id, path, {
          parent: "root",
          heatShare: heat,
          changes: changes ?? 20,
          kind: kind ?? "folder",
          description: description ?? `What ${path} is`,
          fit: territoryFit({
            containment,
            partner: partner === undefined ? REACHES_ELSEWHERE : partner,
          }),
        }),
    ),
  ];
  return reportOf(
    parts.map(({ id, path }) =>
      fileStats(`${path}/index.ts`, { territory: id }),
    ),
    [],
    [],
    {
      territories: {
        recommended: 1,
        details: [{ level: 1, ids: parts.map(({ id }) => id) }],
        nodes,
      },
      verdict: verdictOfParts(parts, verdict),
      ...overrides,
    },
  );
};

export const boundaryOn = (
  rank: number,
  territories: readonly string[],
): Report["entryPoints"][number] =>
  entryPointOf(rank, {
    territories,
    evidence: {
      containment: 0.35,
      distantPairs: 79,
      heatShare: 0.1,
      codeHeatShare: 0.12,
    },
    findings: [
      {
        kind: "boundary",
        verdict: "The boundary does not hold.",
        designMove: "Move a boundary: bring what changes together into one.",
        evidence: {
          containment: 0.35,
          distantPairs: 79,
          heatShare: 0.1,
          codeHeatShare: 0.12,
        },
        files: [],
        territories,
      },
    ],
  });

export const erosionOf = (
  verdict: "eroding" | "improving" | "holding" | "unknown",
  windows = 8,
): NonNullable<Report["erosion"]> => ({
  verdict,
  inactiveSince: null,
  windows,
  locality: { from: 0.8, to: 0.6, slope: -0.02 },
  propagationCost: null,
});
