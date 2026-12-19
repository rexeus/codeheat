import type { Report } from "@codeheat/engine";

import { distinctNameParts } from "../territories/distinct-names.js";
import {
  isRealTerritory,
  NO_REAL_TERRITORY,
} from "../territories/territory-index.js";
import type {
  NameParts,
  TerritoryIndex,
} from "../territories/territory-index.js";
import { leaksOf } from "../verdict/leaks.js";

export type BoundaryRow = {
  readonly id: string;
  readonly name: NameParts;
  readonly heatShare: number;
  readonly containment: number;
  readonly leaks: boolean;
  readonly partner: { readonly name: string; readonly share: number } | null;
};

export type WeakStructure =
  | { readonly kind: "none"; readonly note: string }
  | {
      readonly kind: "some";
      readonly leaking: number;
      readonly leakShare: number;
      readonly limit: number;
      readonly rows: readonly BoundaryRow[];
      readonly unjudged: number;
    };

const NO_TERRITORIES =
  "This report has no territories; analyze again with a current codeheat.";

export const weakStructureOf = (
  report: Report,
  index: TerritoryIndex,
): WeakStructure => {
  if (index.recommended.length === 0) {
    return { kind: "none", note: NO_TERRITORIES };
  }
  const real = index.recommended.filter((territory) =>
    isRealTerritory(territory),
  ).length;
  if (real === 0) {
    return { kind: "none", note: NO_REAL_TERRITORY };
  }
  const leaks = leaksOf(report, index);
  if (leaks === null) {
    return {
      kind: "none",
      note: `No territory has enough changes to judge: it takes ${report.thresholds.minModuleCommits} counted changes and a partner to leak to, and test code is not judged.`,
    };
  }
  const nameOf = distinctNameParts(index.recommended);
  const partnerName = (id: string): string => {
    const partner = index.visibleOf(id) ?? index.byId.get(id);
    return partner === undefined ? id : nameOf(partner).base;
  };
  const rows = leaks.judged.map(({ territory, containment, leaks: leaky }) => {
    const partner = territory.fit?.partner ?? null;
    return {
      id: territory.id,
      name: nameOf(territory),
      heatShare: territory.heatShare,
      containment,
      leaks: leaky,
      partner:
        partner === null
          ? null
          : { name: partnerName(partner.territory), share: partner.share },
    };
  });
  return {
    kind: "some",
    leaking: leaks.leaking,
    leakShare: leaks.heatShare,
    limit: report.thresholds.maxEntryContainment,
    rows,
    unjudged: real - rows.length,
  };
};
