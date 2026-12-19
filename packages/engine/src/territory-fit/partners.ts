import { Order } from "effect";

import { MIN_SHARED_COMMITS } from "../coupling/coupling.js";
import type { ModuleCoChange } from "../distant/module-co-change.js";
import { roundReported } from "../report/precision.js";
import type { TerritoryFit } from "../report/territory-fit.js";

type Partner = NonNullable<TerritoryFit["partner"]>;

const beats = (candidate: Partner, known: Partner | undefined): boolean =>
  known === undefined ||
  candidate.sharedChanges > known.sharedChanges ||
  (candidate.sharedChanges === known.sharedChanges &&
    Order.String(candidate.territory, known.territory) < 0);

export const strongestPartners = ({
  commits,
  shared,
}: ModuleCoChange): ReadonlyMap<string, Partner> => {
  const partners = new Map<string, Partner>();
  const offer = (from: string, to: string, sharedChanges: number): void => {
    const own = commits.get(from) ?? 0;
    const candidate = {
      territory: to,
      sharedChanges,
      share: roundReported(own === 0 ? 0 : sharedChanges / own),
    };
    if (beats(candidate, partners.get(from))) {
      partners.set(from, candidate);
    }
  };
  for (const [low, others] of shared) {
    for (const [high, sharedChanges] of others) {
      if (sharedChanges >= MIN_SHARED_COMMITS) {
        offer(low, high, sharedChanges);
        offer(high, low, sharedChanges);
      }
    }
  }
  return partners;
};
