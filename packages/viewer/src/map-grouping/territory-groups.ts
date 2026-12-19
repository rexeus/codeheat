import type { FileStats, Report } from "@codeheat/engine";

import {
  isRealTerritory,
  territoryName,
} from "../territories/territory-index.js";
import type { Territory } from "../territories/territory-index.js";

type Territories = Report["territories"];

export type Group = {
  readonly territory: Territory;
  readonly files: readonly FileStats[];
};

export const visibleAt = (
  { details }: Territories,
  level: number,
): ReadonlySet<string> =>
  new Set(details.find((detail) => detail.level === level)?.ids ?? []);

export const groupFilesAt = (
  territories: Territories,
  files: readonly FileStats[],
  level: number,
): Group[] => {
  const byId = new Map(territories.nodes.map((node) => [node.id, node]));
  const visible = visibleAt(territories, level);
  const visibleOf = new Map<string, string | undefined>();
  const climb = (id: string): string | undefined => {
    if (!visibleOf.has(id)) {
      let current = byId.get(id);
      while (current !== undefined && !visible.has(current.id)) {
        current =
          current.parent === null ? undefined : byId.get(current.parent);
      }
      visibleOf.set(id, current?.id);
    }
    return visibleOf.get(id);
  };
  const held = new Map<string, FileStats[]>();
  for (const file of files) {
    const id = climb(file.territory);
    if (id !== undefined) {
      const own = held.get(id) ?? [];
      own.push(file);
      held.set(id, own);
    }
  }
  const order = territories.details.find((detail) => detail.level === level);
  return (order?.ids ?? []).flatMap((id) => {
    const territory = byId.get(id);
    const own = held.get(id);
    return territory === undefined || own === undefined
      ? []
      : [{ territory, files: own }];
  });
};

export type DetailChoice = {
  readonly level: number;
  readonly territories: number;
  readonly recommended: boolean;
};

export const detailChoices = (territories: Territories): DetailChoice[] => {
  const byId = new Map(territories.nodes.map((node) => [node.id, node]));
  return territories.details.map(({ level, ids }) => ({
    level,
    territories: ids.filter((id) => {
      const node = byId.get(id);
      return node !== undefined && isRealTerritory(node);
    }).length,
    recommended: level === territories.recommended,
  }));
};

export const groupName = ({ territory }: Group): string =>
  territoryName(territory);
