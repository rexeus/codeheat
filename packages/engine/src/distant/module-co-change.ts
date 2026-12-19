import { Order } from "effect";

import { MIN_SHARED_COMMITS } from "../coupling/coupling.js";
import type { ModuleCoupling } from "../report/module-coupling.js";
import type { Module } from "../report/module.js";
import { roundReported } from "../report/precision.js";

const MAX_MODULE_COUPLINGS = 200;

export type ModuleCoChange = {
  readonly commits: ReadonlyMap<string, number>;
  readonly shared: ReadonlyMap<string, ReadonlyMap<string, number>>;
};

export const moduleCoChange = (
  touched: ReadonlyArray<ReadonlySet<string>>,
  modules: ReadonlyArray<Pick<Module, "path" | "commits" | "testOnly">>,
  minModuleCommits: number,
): ModuleCoChange => {
  const commits = new Map(
    modules
      .filter(
        (module) => module.commits >= minModuleCommits && !module.testOnly,
      )
      .map((module) => [module.path, module.commits]),
  );
  const shared = new Map<string, Map<string, number>>();
  for (const commit of touched) {
    const ranked = [...commit]
      .filter((path) => commits.has(path))
      .toSorted((a, b) => Order.String(a, b));
    for (const [index, low] of ranked.entries()) {
      const partners = shared.get(low) ?? new Map<string, number>();
      for (const high of ranked.slice(index + 1)) {
        partners.set(high, (partners.get(high) ?? 0) + 1);
      }
      shared.set(low, partners);
    }
  }
  return { commits, shared };
};

export const sharedShare = (
  { commits, shared }: ModuleCoChange,
  a: string,
  b: string,
): number => {
  const [low, high] = Order.String(a, b) <= 0 ? [a, b] : [b, a];
  const both = shared.get(low)?.get(high) ?? 0;
  const smaller = Math.min(commits.get(a) ?? 0, commits.get(b) ?? 0);
  return smaller === 0 ? 0 : both / smaller;
};

const byShare = (a: ModuleCoupling, b: ModuleCoupling): number =>
  b.share - a.share ||
  b.sharedCommits - a.sharedCommits ||
  Order.String(a.a, b.a) ||
  Order.String(a.b, b.b);

export const moduleCouplings = (
  coChange: ModuleCoChange,
): ReadonlyArray<ModuleCoupling> =>
  [...coChange.shared]
    .flatMap(([a, partners]) =>
      [...partners]
        .filter(([, sharedCommits]) => sharedCommits >= MIN_SHARED_COMMITS)
        .map(([b, sharedCommits]) => ({
          a,
          b,
          sharedCommits,
          share: roundReported(sharedShare(coChange, a, b)),
        })),
    )
    .toSorted(byShare)
    .slice(0, MAX_MODULE_COUPLINGS);
