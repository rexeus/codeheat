import { Schema } from "effect";

import { ModuleErosion } from "./erosion.js";
import { ModuleFixes } from "./fix-density.js";
import { Count, UnitInterval } from "./scalars.js";

const TerritoryPartner = Schema.Struct({
  territory: Schema.String,
  sharedChanges: Count,
  share: UnitInterval,
});

export const TerritoryFit = Schema.Struct({
  detail: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  containment: Schema.NullOr(UnitInterval),
  radius: Schema.NullOr(Schema.Int.check(Schema.isGreaterThanOrEqualTo(1))),
  partner: Schema.NullOr(TerritoryPartner),
  distantPairs: Count,
  hiddenPairs: Count,
  cliques: Count,
  erosion: Schema.NullOr(ModuleErosion),
  chronicFiles: Count,
  acuteFiles: Count,
  chronicShare: UnitInterval,
  fixDensity: Schema.NullOr(ModuleFixes),
});
export type TerritoryFit = typeof TerritoryFit.Type;
