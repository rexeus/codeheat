import { Schema } from "effect";

import { ChangeRadius, PropagationCost } from "./change-radius.js";
import { Count } from "./scalars.js";

export const SeriesWindow = Schema.Struct({
  since: Schema.String,
  until: Schema.String,
  changes: Count,
  active: Schema.Boolean,
  changeRadius: Schema.NullOr(ChangeRadius),
  propagationCost: Schema.NullOr(PropagationCost),
});
export type SeriesWindow = typeof SeriesWindow.Type;
