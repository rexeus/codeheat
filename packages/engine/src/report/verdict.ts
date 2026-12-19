import { Schema } from "effect";

import { UnitInterval } from "./scalars.js";

export const Verdict = Schema.Struct({
  level: Schema.Literals(["holds", "mixed", "strained", "unknown"]),
  reason: Schema.NullOr(
    Schema.Literals(["no-territories", "quiet-window", "too-little-evidence"]),
  ),
  leakShare: UnitInterval,
  coverage: UnitInterval,
  judged: Schema.Array(Schema.String),
  leaking: Schema.Array(Schema.String),
  eroding: Schema.Boolean,
});
export type Verdict = typeof Verdict.Type;
