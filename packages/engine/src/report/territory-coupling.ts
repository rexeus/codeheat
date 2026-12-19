import { Schema } from "effect";

import { Count, UnitInterval } from "./scalars.js";

export const TerritoryCoupling = Schema.Struct({
  a: Schema.String,
  b: Schema.String,
  sharedChanges: Count,
  distantPairs: Count,
  hiddenPairs: Count,
});
export type TerritoryCoupling = typeof TerritoryCoupling.Type;

export const TerritoryClique = Schema.Struct({
  territories: Schema.Array(Schema.String),
  sharedChanges: Count,
  weakestShare: UnitInterval,
  heatShare: UnitInterval,
  codeHeatShare: UnitInterval,
});
export type TerritoryClique = typeof TerritoryClique.Type;
