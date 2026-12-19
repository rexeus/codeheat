import { Schema } from "effect";

import { Count } from "./scalars.js";

export const AnalysisWindow = Schema.Struct({
  since: Schema.String,
  until: Schema.String,
  commits: Count,
  realCommits: Count,
  couplingCommits: Count,
  lastCommitAt: Schema.NullOr(Schema.String),
});
