import { Schema } from "effect";

import { Count, UnitInterval } from "./scalars.js";

export const TrendLine = Schema.Struct({
  from: Schema.Finite,
  to: Schema.Finite,
  slope: Schema.Finite,
});
export type TrendLine = typeof TrendLine.Type;

export const ModuleErosion = Schema.Struct({
  ...TrendLine.fields,
  verdict: Schema.Literals(["eroding", "improving", "holding"]),
  windows: Count,
  cohesion: Schema.Array(Schema.NullOr(UnitInterval)),
  recent: Schema.Boolean,
});
export type ModuleErosion = typeof ModuleErosion.Type;

export const Erosion = Schema.Struct({
  verdict: Schema.Literals(["eroding", "improving", "holding", "unknown"]),
  inactiveSince: Schema.NullOr(Schema.String),
  windows: Count,
  locality: Schema.NullOr(TrendLine),
  propagationCost: Schema.NullOr(TrendLine),
});
export type Erosion = typeof Erosion.Type;
