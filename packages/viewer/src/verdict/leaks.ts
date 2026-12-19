import type { Report } from "@codeheat/engine";

import type {
  Territory,
  TerritoryIndex,
} from "../territories/territory-index.js";

type JudgedTerritory = {
  readonly territory: Territory;
  readonly containment: number;
  readonly leaks: boolean;
};

export type Leaks = {
  readonly judged: readonly JudgedTerritory[];
  readonly leaking: number;
  readonly heatShare: number;
};

export const leaksOf = (
  { verdict }: Report,
  territories: TerritoryIndex,
): Leaks | null => {
  const leaking = new Set(verdict.leaking);
  const judged = verdict.judged.flatMap((id): JudgedTerritory[] => {
    const territory = territories.byId.get(id);
    const containment = territory?.fit?.containment ?? null;
    return territory === undefined || containment === null
      ? []
      : [{ territory, containment, leaks: leaking.has(id) }];
  });
  if (judged.length === 0) {
    return null;
  }
  return {
    judged,
    leaking: judged.filter(({ leaks }) => leaks).length,
    heatShare: verdict.leakShare,
  };
};
