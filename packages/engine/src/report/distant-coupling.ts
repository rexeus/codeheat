import { Schema } from "effect";

import { ImportRelation } from "./import-relation.js";
import { Count, UnitInterval } from "./scalars.js";

export const DistantCoupling = Schema.Struct({
  a: Schema.String,
  b: Schema.String,
  sharedCommits: Count,
  strength: UnitInterval,
  distance: Count,
  crossesModule: Schema.Boolean,
  modules: Schema.Struct({ a: Schema.String, b: Schema.String }),
  imports: ImportRelation,
  score: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
});
export type DistantCoupling = typeof DistantCoupling.Type;
