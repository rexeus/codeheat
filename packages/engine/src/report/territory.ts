import { Schema } from "effect";

import { Count, UnitInterval } from "./scalars.js";
import { TerritoryFit } from "./territory-fit.js";

const TerritoryKind = Schema.Literals([
  "package",
  "folder",
  "group",
  "other",
  "tests",
]);

export const Territory = Schema.Struct({
  id: Schema.String,
  path: Schema.String,
  kind: TerritoryKind,
  parent: Schema.NullOr(Schema.String),
  children: Schema.Array(Schema.String),
  files: Count,
  testFiles: Count,
  changes: Count,
  heatShare: UnitInterval,
  description: Schema.String,
  splitReason: Schema.NullOr(Schema.String),
  fit: Schema.NullOr(TerritoryFit),
});
export type Territory = typeof Territory.Type;

const TerritoryDetail = Schema.Struct({
  level: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  ids: Schema.Array(Schema.String),
});

export const Territories = Schema.Struct({
  recommended: Count,
  details: Schema.Array(TerritoryDetail),
  nodes: Schema.Array(Territory),
});
export type Territories = typeof Territories.Type;
