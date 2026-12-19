import { Schema } from "effect";

import { Count, UnitDelta, UnitInterval } from "./scalars.js";

export const Comparison = Schema.Struct({
  previousSince: Schema.String,
  previousUntil: Schema.String,
  previousCommits: Count,
  previousRealCommits: Count,
  previousTruncated: Schema.Boolean,
});

export const FileTrend = Schema.Struct({
  previousScore: UnitInterval,
  previousRevisions: Count,
  scoreDelta: UnitDelta,
  newlyActive: Schema.Boolean,
});
