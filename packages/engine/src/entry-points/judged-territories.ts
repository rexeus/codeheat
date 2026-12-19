import type { TerritoryFit } from "../report/territory-fit.js";
import type { Territories, Territory } from "../report/territory.js";
import { isTerritoryKind } from "../territories/recommend.js";

export type Judged = Territory & {
  readonly fit: TerritoryFit;
  readonly codeHeatShare: number;
};

export const isChronic = (
  { chronicShare }: TerritoryFit,
  minChronicShare: number,
): boolean => chronicShare >= minChronicShare;

export const judgedTerritories = (
  { recommended, details, nodes }: Territories,
  minChanges: number,
  codeHeat: ReadonlyMap<string, number>,
): ReadonlyArray<Judged> => {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const visible = details.find(({ level }) => level === recommended)?.ids ?? [];
  return visible.flatMap((id) => {
    const node = byId.get(id);
    return node !== undefined &&
      node.fit !== null &&
      isTerritoryKind(node.kind) &&
      node.changes >= minChanges
      ? [{ ...node, fit: node.fit, codeHeatShare: codeHeat.get(id) ?? 0 }]
      : [];
  });
};
