import { Schema } from "effect";

import { Count, UnitInterval } from "./scalars.js";

export const Clique = Schema.Struct({
  modules: Schema.Array(Schema.String),
  sharedCommits: Count,
  weakestShare: UnitInterval,
  reason: Schema.String,
});
export type Clique = typeof Clique.Type;
