import { Schema } from "effect";

import { ModuleErosion } from "./erosion.js";
import { ModuleFixes } from "./fix-density.js";
import { Count, UnitDelta, UnitInterval } from "./scalars.js";

const ModulePartner = Schema.Struct({
  path: Schema.String,
  sharedCommits: Count,
  contractsOnly: Schema.Boolean,
});

const ModuleTrend = Schema.Struct({
  previousCohesion: UnitInterval,
  cohesionDelta: UnitDelta,
});

const ModuleDepth = Schema.Struct({
  exports: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  implementationLines: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  linesPerExport: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
});

export const Module = Schema.Struct({
  path: Schema.String,
  kind: Schema.Literals(["package", "directory"]),
  files: Count,
  testOnly: Schema.Boolean,
  commits: Count,
  localCommits: Count,
  cohesion: Schema.NullOr(UnitInterval),
  radius: Schema.NullOr(Schema.Int.check(Schema.isGreaterThanOrEqualTo(1))),
  partners: Schema.Array(ModulePartner),
  entryPoints: Schema.Array(Schema.String),
  interfaceCommits: Count,
  implementationCommits: Count,
  leakage: Schema.NullOr(UnitInterval),
  leakyInterface: Schema.Boolean,
  depth: Schema.NullOr(ModuleDepth),
  trend: Schema.NullOr(ModuleTrend),
  erosion: Schema.NullOr(ModuleErosion),
  fixDensity: Schema.NullOr(ModuleFixes),
});
export type Module = typeof Module.Type;
