import { Schema } from "effect";

import { ChangeRadius, PropagationCost } from "./change-radius.js";
import { EntryPoint } from "./entry-point.js";
import { Erosion } from "./erosion.js";
import { FixDensity } from "./fix-density.js";
import { SeriesWindow } from "./series.js";
import { TerritoryClique, TerritoryCoupling } from "./territory-coupling.js";
import { Territories } from "./territory.js";
import { Verdict } from "./verdict.js";

export const DesignFitFields = {
  verdict: Verdict,
  changeRadius: Schema.NullOr(ChangeRadius),
  propagationCost: Schema.NullOr(PropagationCost),
  series: Schema.Array(SeriesWindow),
  seriesSince: Schema.NullOr(Schema.String),
  erosion: Schema.NullOr(Erosion),
  fixDensity: FixDensity,
  territories: Territories,
  territoryCoupling: Schema.Array(TerritoryCoupling),
  territoryCliques: Schema.Array(TerritoryClique),
  entryPoints: Schema.Array(EntryPoint),
};
