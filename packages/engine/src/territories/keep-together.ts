const TOGETHER_JACCARD = 0.4;
const TOGETHER_MIN_SHARED = 5;
const MAX_GROUP_FOLDERS = 3;

export type Tally = {
  readonly per: ReadonlyMap<string, number>;
  readonly pair: ReadonlyMap<string, number>;
};

export const pairKey = (x: string, y: string): string =>
  x < y ? `${x}\0${y}` : `${y}\0${x}`;

type Link = { readonly shared: number; readonly jaccard: number };

const linkOf = ({ per, pair }: Tally, x: string, y: string): Link => {
  const shared = pair.get(pairKey(x, y)) ?? 0;
  const either = (per.get(x) ?? 0) + (per.get(y) ?? 0) - shared;
  return { shared, jaccard: either === 0 ? 0 : shared / either };
};

const holds = ({ shared, jaccard }: Link): boolean =>
  jaccard >= TOGETHER_JACCARD && shared >= TOGETHER_MIN_SHARED;

export type Together = {
  readonly folders: ReadonlyArray<string>;
  readonly link: Link;
};

const strongPairs = (
  siblings: ReadonlyArray<string>,
  tally: Tally,
): ReadonlyArray<{ x: string; y: string; link: Link }> => {
  const known = new Set(siblings);
  return [...tally.pair.keys()]
    .map((key) => key.split("\0"))
    .flatMap(([x, y]) => (x === undefined || y === undefined ? [] : [{ x, y }]))
    .filter(({ x, y }) => known.has(x) && known.has(y))
    .map(({ x, y }) => ({ x, y, link: linkOf(tally, x, y) }))
    .filter(({ link }) => holds(link))
    .toSorted((a, b) => b.link.jaccard - a.link.jaccard);
};

const merged = (
  left: Together,
  right: Together,
  link: Link,
  tally: Tally,
): Together | undefined => {
  const folders = [...left.folders, ...right.folders];
  const complete = left.folders.every((u) =>
    right.folders.every((v) => holds(linkOf(tally, u, v))),
  );
  return folders.length > MAX_GROUP_FOLDERS || !complete
    ? undefined
    : { folders, link: left.folders.length > 1 ? left.link : link };
};

export const keepTogether = (
  siblings: ReadonlyArray<string>,
  tally: Tally,
): ReadonlyArray<Together> => {
  const groupOf = new Map<string, Together>(
    siblings.map((folder) => [
      folder,
      { folders: [folder], link: { shared: 0, jaccard: 0 } },
    ]),
  );
  for (const { x, y, link } of strongPairs(siblings, tally)) {
    const left = groupOf.get(x);
    const right = groupOf.get(y);
    const together =
      left === undefined || right === undefined || left === right
        ? undefined
        : merged(left, right, link, tally);
    if (together !== undefined) {
      for (const folder of together.folders) {
        groupOf.set(folder, together);
      }
    }
  }
  return [...new Set(groupOf.values())];
};
