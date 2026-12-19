import { Schema } from "effect";

import { Count, UnitInterval } from "./scalars.js";

export const CopyFamily = Schema.Struct({
  files: Schema.Array(Schema.String),
  similarity: Schema.Struct({ min: UnitInterval, max: UnitInterval }),
  testOnly: Schema.Boolean,
  sharedChanges: Count,
  changesToAll: Count,
});
export type CopyFamily = typeof CopyFamily.Type;
