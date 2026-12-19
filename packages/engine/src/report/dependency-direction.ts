import { Schema } from "effect";

import { Count } from "./scalars.js";

export const DependencyDirection = Schema.Struct({
  from: Schema.String,
  to: Schema.String,
  importingFiles: Count,
  changesTogether: Count,
  fromCommits: Count,
  toCommits: Count,
  ratio: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(1)),
  reason: Schema.String,
});
export type DependencyDirection = typeof DependencyDirection.Type;
