import { territoryNameParts } from "./territory-index.js";
import type { NameParts, Territory } from "./territory-index.js";

const qualified = ({ dir, base }: NameParts, depth: number): NameParts => {
  const folders = dir.split("/").filter((folder) => folder !== "");
  const kept = folders.length - Math.min(depth, folders.length);
  return {
    dir: kept === 0 ? "" : `${folders.slice(0, kept).join("/")}/`,
    base: [...folders.slice(kept), base].join("/"),
  };
};

const hasDuplicates = (names: readonly string[]): boolean =>
  new Set(names).size < names.length;

const depthToTellApart = (group: readonly NameParts[]): number => {
  const deepest = Math.max(
    ...group.map(({ dir }) => dir.split("/").filter(Boolean).length),
  );
  for (let depth = 1; depth < deepest; depth += 1) {
    if (!hasDuplicates(group.map((parts) => qualified(parts, depth).base))) {
      return depth;
    }
  }
  return deepest;
};

export const distinctNameParts = (
  territories: readonly Territory[],
): ((territory: Territory) => NameParts) => {
  const parts = new Map(
    territories.map((territory) => [
      territory.id,
      territoryNameParts(territory),
    ]),
  );
  const groups = new Map<string, (readonly [string, NameParts])[]>();
  for (const entry of parts) {
    const [, { base }] = entry;
    groups.set(base, [...(groups.get(base) ?? []), entry]);
  }
  const shown = new Map<string, NameParts>();
  for (const members of groups.values()) {
    const depth =
      members.length > 1
        ? depthToTellApart(members.map(([, memberParts]) => memberParts))
        : 0;
    for (const [id, memberParts] of members) {
      shown.set(id, depth === 0 ? memberParts : qualified(memberParts, depth));
    }
  }
  return (territory) =>
    shown.get(territory.id) ?? territoryNameParts(territory);
};
