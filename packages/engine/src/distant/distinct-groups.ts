import { Order } from "effect";

type Group = {
  readonly modules: ReadonlyArray<string>;
  readonly sharedCommits: number;
};

export type IsLinked = (a: string, b: string) => boolean;

const isWithin = (
  part: ReadonlyArray<string>,
  whole: ReadonlyArray<string>,
): boolean => part.every((member) => whole.includes(member));

const commonMembers = (a: Group, b: Group): number =>
  a.modules.filter((member) => b.modules.includes(member)).length;

const strongestFirst = (a: Group, b: Group): number =>
  b.sharedCommits - a.sharedCommits ||
  b.modules.length - a.modules.length ||
  Order.String(a.modules.join("\n"), b.modules.join("\n"));

const isOneUnit = (a: Group, b: Group, isLinked: IsLinked): boolean => {
  const union = [...new Set([...a.modules, ...b.modules])];
  return union.every((first, index) =>
    union.slice(index + 1).every((second) => isLinked(first, second)),
  );
};

const requiredOverlap = (larger: number): number =>
  Math.min(larger - 1, Math.ceil(0.8 * larger));

const areVariants = (a: Group, b: Group, isLinked: IsLinked): boolean =>
  commonMembers(a, b) >=
    requiredOverlap(Math.max(a.modules.length, b.modules.length)) &&
  isOneUnit(a, b, isLinked);

export const distinctGroups = <Item extends Group>(
  groups: ReadonlyArray<Item>,
  isLinked: IsLinked,
): ReadonlyArray<Item> => {
  const maximal = groups.filter(
    (group) =>
      !groups.some(
        (other) =>
          other.modules.length > group.modules.length &&
          isWithin(group.modules, other.modules),
      ),
  );
  const kept: Array<Item> = [];
  for (const group of maximal.toSorted(strongestFirst)) {
    if (!kept.some((stronger) => areVariants(group, stronger, isLinked))) {
      kept.push(group);
    }
  }
  return kept;
};
