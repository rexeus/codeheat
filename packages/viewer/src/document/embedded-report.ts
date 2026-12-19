import type { Report } from "@codeheat/engine";

export const REPORT_ELEMENT_ID = "report";

const LESS_THAN_ESCAPE = "\\u003c";

export const serializeReport = (report: Report): string =>
  JSON.stringify(report).replaceAll("<", LESS_THAN_ESCAPE);

const isReport = (value: unknown): value is Report =>
  typeof value === "object" &&
  value !== null &&
  "schemaVersion" in value &&
  value.schemaVersion === 1 &&
  "files" in value &&
  Array.isArray(value.files) &&
  "couplings" in value &&
  Array.isArray(value.couplings);

const DESIGN_FIT_DEFAULTS = {
  verdict: {
    level: "unknown",
    reason: "no-territories",
    leakShare: 0,
    coverage: 0,
    judged: [],
    leaking: [],
    eroding: false,
  },
  territories: { recommended: 0, details: [], nodes: [] },
  territoryCoupling: [],
  territoryCliques: [],
  entryPoints: [],
  changeRadius: null,
  propagationCost: null,
  erosion: null,
} satisfies Partial<Report>;

const OLDER_THRESHOLDS = { maxCoupledTerritories: 24 } satisfies Partial<
  Report["thresholds"]
>;

export const parseReport = (json: string): Report => {
  const value: unknown = JSON.parse(json);
  if (!isReport(value)) {
    throw new TypeError(
      "The embedded document is not a codeheat report (schemaVersion 1).",
    );
  }
  return {
    ...DESIGN_FIT_DEFAULTS,
    ...value,
    thresholds: { ...OLDER_THRESHOLDS, ...value.thresholds },
  };
};
