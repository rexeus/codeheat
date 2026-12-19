import { Order } from "effect";

import { MIN_SHARED_COMMITS } from "../coupling/coupling.js";
import type { Clique } from "../report/clique.js";
import { roundReported } from "../report/precision.js";
import { distinctGroups } from "./distinct-groups.js";
import { sharedShare } from "./module-co-change.js";
import type { ModuleCoChange } from "./module-co-change.js";
import { supportedSubgroups } from "./supported-groups.js";

export const MIN_CLIQUE_SHARE = 0.3;

const MIN_CLIQUE_SIZE = 3;

const MAX_CLIQUES = 50;

const MAX_SEARCHED_GROUPS = 1000;

const MAX_ENUMERATED_GROUPS = 20000;

type Adjacency = ReadonlyMap<string, ReadonlySet<string>>;

const linkedModules = (coChange: ModuleCoChange): Adjacency => {
  const linked = new Map<string, Set<string>>();
  const link = (from: string, to: string): void => {
    linked.set(from, (linked.get(from) ?? new Set<string>()).add(to));
  };
  for (const [low, partners] of coChange.shared) {
    for (const [high, sharedCommits] of partners) {
      if (
        sharedCommits >= MIN_SHARED_COMMITS &&
        sharedShare(coChange, low, high) >= MIN_CLIQUE_SHARE
      ) {
        link(low, high);
        link(high, low);
      }
    }
  }
  return linked;
};

const intersection = (
  a: ReadonlySet<string>,
  b: ReadonlySet<string>,
): Set<string> => new Set([...a].filter((path) => b.has(path)));

const extend = (
  search: {
    readonly adjacency: Adjacency;
    readonly found: Array<ReadonlyArray<string>>;
  },
  members: ReadonlyArray<string>,
  candidates: Set<string>,
  excluded: Set<string>,
): void => {
  const { adjacency, found } = search;
  if (found.length >= MAX_ENUMERATED_GROUPS) {
    return;
  }
  if (candidates.size === 0) {
    if (excluded.size === 0) {
      found.push(members);
    }
    return;
  }
  const pivot = [...candidates, ...excluded].reduce((best, path) =>
    intersection(candidates, adjacency.get(path) ?? new Set()).size >
    intersection(candidates, adjacency.get(best) ?? new Set()).size
      ? path
      : best,
  );
  const skipped = adjacency.get(pivot) ?? new Set<string>();
  for (const path of [...candidates].filter((each) => !skipped.has(each))) {
    const neighbours = adjacency.get(path) ?? new Set<string>();
    extend(
      search,
      [...members, path],
      intersection(candidates, neighbours),
      intersection(excluded, neighbours),
    );
    candidates.delete(path);
    excluded.add(path);
  }
};

const weakestLink = (
  members: ReadonlyArray<string>,
  coChange: ModuleCoChange,
): number =>
  Math.min(
    ...members.flatMap((low, index) =>
      members.slice(index + 1).map((high) => {
        const [first, second] =
          Order.String(low, high) <= 0 ? [low, high] : [high, low];
        return coChange.shared.get(first)?.get(second) ?? 0;
      }),
    ),
  );

const percentOf = (share: number): number => Math.round(share * 100);

const reasonFor = (
  size: number,
  weakestShare: number,
  sharedCommits: number,
): string =>
  `${size} modules of which every pair shares at least ${percentOf(weakestShare)}% of the smaller one's changes; ${sharedCommits} ${sharedCommits === 1 ? "change touched" : "changes touched"} all of them`;

const toClique = (
  members: ReadonlyArray<string>,
  coChange: ModuleCoChange,
  touched: ReadonlyArray<ReadonlySet<string>>,
): Clique => {
  const modules = members.toSorted((a, b) => Order.String(a, b));
  const weakest = Math.min(
    ...modules.flatMap((a, index) =>
      modules.slice(index + 1).map((b) => sharedShare(coChange, a, b)),
    ),
  );
  const sharedCommits = touched.filter((commit) =>
    modules.every((path) => commit.has(path)),
  ).length;
  return {
    modules,
    sharedCommits,
    weakestShare: roundReported(weakest),
    reason: reasonFor(modules.length, weakest, sharedCommits),
  };
};

const byUnity = (a: Clique, b: Clique): number =>
  b.sharedCommits - a.sharedCommits ||
  b.weakestShare - a.weakestShare ||
  b.modules.length - a.modules.length ||
  Order.String(a.modules.join("\n"), b.modules.join("\n"));

export type Cliques = {
  readonly cliques: ReadonlyArray<Clique>;
  readonly partial: boolean;
};

export const findCliques = (
  coChange: ModuleCoChange,
  touched: ReadonlyArray<ReadonlySet<string>>,
): Cliques => {
  const adjacency = linkedModules(coChange);
  const enumerated: Array<ReadonlyArray<string>> = [];
  extend(
    { adjacency, found: enumerated },
    [],
    new Set(adjacency.keys()),
    new Set(),
  );
  const maximal = enumerated
    .filter((members) => members.length >= MIN_CLIQUE_SIZE)
    .map((members) => members.toSorted((a, b) => Order.String(a, b)));
  const searched = maximal
    .map((members) => ({ members, evidence: weakestLink(members, coChange) }))
    .toSorted(
      (a, b) =>
        b.evidence - a.evidence ||
        b.members.length - a.members.length ||
        Order.String(a.members.join("\n"), b.members.join("\n")),
    )
    .slice(0, MAX_SEARCHED_GROUPS)
    .map(({ members }) =>
      supportedSubgroups(members, touched, MIN_CLIQUE_SIZE, MIN_SHARED_COMMITS),
    );
  const groups = searched.flatMap(({ groups: found }) => found);
  const cliques = distinctGroups(
    [
      ...new Map(
        groups.map((members) => [members.join("\n"), members]),
      ).values(),
    ].map((members) => toClique(members, coChange, touched)),
    (a, b) => adjacency.get(a)?.has(b) === true,
  )
    .toSorted(byUnity)
    .slice(0, MAX_CLIQUES);
  return {
    cliques,
    partial:
      enumerated.length >= MAX_ENUMERATED_GROUPS ||
      maximal.length > MAX_SEARCHED_GROUPS ||
      searched.some(({ partial }) => partial),
  };
};
