import { Schema } from "effect";

import { Count, UnitInterval } from "./scalars.js";

export const ModuleCoupling = Schema.Struct({
  a: Schema.String,
  b: Schema.String,
  sharedCommits: Count,
  share: UnitInterval,
});
export type ModuleCoupling = typeof ModuleCoupling.Type;
