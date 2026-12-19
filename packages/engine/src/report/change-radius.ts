import { Schema } from "effect";

import { Count, UnitInterval } from "./scalars.js";

const ModuleCount = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));

export const ChangeRadius = Schema.Struct({
  changes: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  median: ModuleCount,
  p90: ModuleCount,
  local: UnitInterval,
});
export type ChangeRadius = typeof ChangeRadius.Type;

export const PropagationCost = Schema.Struct({
  cost: UnitInterval,
  files: Count.check(Schema.isGreaterThanOrEqualTo(2)),
});
export type PropagationCost = typeof PropagationCost.Type;
