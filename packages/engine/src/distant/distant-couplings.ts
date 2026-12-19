import { Order } from "effect";

import { directoryDistance } from "../coupling/pair.js";
import type { ModuleRef } from "../modules/detect.js";
import { isTestPath } from "../modules/test-path.js";
import type { DistantCoupling } from "../report/distant-coupling.js";
import { roundReported } from "../report/precision.js";
import type { Coupling } from "../report/report.js";

const MAX_DISTANT_COUPLINGS = 50;

export const MIN_LOCAL_DISTANCE = 3;

const HIDDEN_BOOST = 1.5;

const FULL_EVIDENCE_COMMITS = 10;

export const isJudgeablePair = (coupling: Coupling): boolean =>
  !isTestPath(coupling.a) &&
  !isTestPath(coupling.b) &&
  !(coupling.kinds.a === "contract" && coupling.kinds.b === "contract");

export const isDistantCoupling = (coupling: Coupling): boolean =>
  isJudgeablePair(coupling) &&
  (coupling.crossesModule || coupling.distance >= MIN_LOCAL_DISTANCE);

const probe = (module: string): string =>
  module === "." ? "_" : `${module}/_`;

const moduleDistance = (a: string, b: string): number =>
  directoryDistance(probe(a), probe(b));

const byScore = (a: DistantCoupling, b: DistantCoupling): number =>
  b.score - a.score ||
  b.strength - a.strength ||
  b.sharedCommits - a.sharedCommits ||
  Order.String(a.a, b.a) ||
  Order.String(a.b, b.b);

export const distantCouplings = (
  couplings: ReadonlyArray<Coupling>,
  modules: ReadonlyMap<string, ModuleRef>,
): ReadonlyArray<DistantCoupling> => {
  const distant = couplings.filter((coupling) => isDistantCoupling(coupling));
  const largest = distant.reduce(
    (most, { distance }) => Math.max(most, distance),
    1,
  );
  return distant
    .map((coupling): DistantCoupling => {
      const module = {
        a: modules.get(coupling.a)?.path ?? ".",
        b: modules.get(coupling.b)?.path ?? ".",
      };
      const reach = coupling.crossesModule
        ? 1 + Math.log2(1 + moduleDistance(module.a, module.b))
        : coupling.distance / largest;
      const hidden = coupling.imports === "none" ? HIDDEN_BOOST : 1;
      const evidence = Math.min(
        1,
        coupling.sharedCommits / FULL_EVIDENCE_COMMITS,
      );
      return {
        a: coupling.a,
        b: coupling.b,
        sharedCommits: coupling.sharedCommits,
        strength: coupling.degree,
        distance: coupling.distance,
        crossesModule: coupling.crossesModule,
        modules: module,
        imports: coupling.imports,
        score: roundReported(coupling.degree * reach * hidden * evidence),
      };
    })
    .toSorted(byScore)
    .slice(0, MAX_DISTANT_COUPLINGS);
};
