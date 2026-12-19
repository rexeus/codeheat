import { Order } from "effect";

import { isJudgeablePair } from "../distant/distant-couplings.js";
import type { Coupling } from "../report/report.js";

export type Crossings = {
  readonly pairs: number;
  readonly hidden: number;
};

export type AreaCrossings = {
  readonly ofArea: ReadonlyMap<string, Crossings>;
  readonly ofPair: ReadonlyMap<string, ReadonlyMap<string, Crossings>>;
};

type Tally = { pairs: number; hidden: number };

const add = (tally: Tally | undefined, hidden: boolean): Tally => {
  const own = tally ?? { pairs: 0, hidden: 0 };
  own.pairs += 1;
  own.hidden += hidden ? 1 : 0;
  return own;
};

export const crossingPairs = (
  couplings: ReadonlyArray<Coupling>,
  areaOfFile: ReadonlyMap<string, string>,
  ignored: ReadonlySet<string>,
): AreaCrossings => {
  const ofArea = new Map<string, Tally>();
  const ofPair = new Map<string, Map<string, Tally>>();
  for (const coupling of couplings) {
    const a = areaOfFile.get(coupling.a);
    const b = areaOfFile.get(coupling.b);
    if (
      a === undefined ||
      b === undefined ||
      a === b ||
      ignored.has(a) ||
      ignored.has(b) ||
      !isJudgeablePair(coupling)
    ) {
      continue;
    }
    const hidden = coupling.imports === "none";
    for (const area of [a, b]) {
      ofArea.set(area, add(ofArea.get(area), hidden));
    }
    const [low, high] = Order.String(a, b) <= 0 ? [a, b] : [b, a];
    const partners = ofPair.get(low) ?? new Map<string, Tally>();
    partners.set(high, add(partners.get(high), hidden));
    ofPair.set(low, partners);
  }
  return { ofArea, ofPair };
};

export const NO_CROSSINGS: AreaCrossings = {
  ofArea: new Map(),
  ofPair: new Map(),
};

export const crossingsBetween = (
  { ofPair }: AreaCrossings,
  a: string,
  b: string,
): Crossings => {
  const [low, high] = Order.String(a, b) <= 0 ? [a, b] : [b, a];
  return ofPair.get(low)?.get(high) ?? { pairs: 0, hidden: 0 };
};
