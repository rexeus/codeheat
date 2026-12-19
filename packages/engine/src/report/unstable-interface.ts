import { Schema } from "effect";

import { Count } from "./scalars.js";

export const UnstableInterface = Schema.Struct({
  path: Schema.String,
  module: Schema.String,
  fanIn: Count,
  changes: Count,
  medianDependentChanges: Count,
  changedDependents: Count,
  dependents: Schema.Array(
    Schema.Struct({ path: Schema.String, sharedCommits: Count }),
  ),
  reason: Schema.String,
});
export type UnstableInterface = typeof UnstableInterface.Type;
