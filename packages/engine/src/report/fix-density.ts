import { Schema } from "effect";

import { Count, UnitInterval } from "./scalars.js";

export const FixDensity = Schema.Struct({
  changes: Count,
  fixes: Count,
  conventional: UnitInterval,
  known: Schema.Boolean,
  share: Schema.NullOr(UnitInterval),
});
export type FixDensity = typeof FixDensity.Type;

export const ModuleFixes = Schema.Struct({
  fixes: Count,
  share: UnitInterval,
  spanning: Count,
});
export type ModuleFixes = typeof ModuleFixes.Type;
