import { Schema } from "effect";

import { Clique } from "./clique.js";
import { Comparison, FileTrend } from "./comparison.js";
import { ContractFile, FileKind, UbiquitousFile } from "./contract-file.js";
import { CopyFamily } from "./copy-family.js";
import { DependencyDirection } from "./dependency-direction.js";
import { DesignFitFields } from "./design-fit-fields.js";
import { DistantCoupling } from "./distant-coupling.js";
import { Heat } from "./heat.js";
import { ImportRelation } from "./import-relation.js";
import { ModuleCoupling } from "./module-coupling.js";
import { Module } from "./module.js";
import { Count, UnitInterval } from "./scalars.js";
import { Thresholds } from "./thresholds.js";
import { UnstableInterface } from "./unstable-interface.js";
import { WindowFields } from "./window-fields.js";

const Rank = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));

export const FileStats = Schema.Struct({
  path: Schema.String,
  rank: Rank,
  score: UnitInterval,
  revisions: Count,
  changes: Count,
  linesAdded: Count,
  linesDeleted: Count,
  breadth: Count,
  test: Schema.Boolean,
  module: Schema.String,
  territory: Schema.String,
  loc: Count,
  complexity: Schema.Struct({
    total: Count,
    mean: Schema.Finite,
    max: Count,
  }),
  reasons: Schema.Array(Schema.String),
  trend: Schema.NullOr(FileTrend),
  heat: Schema.NullOr(Heat),
});
export type FileStats = typeof FileStats.Type;

export const Coupling = Schema.Struct({
  a: Schema.String,
  b: Schema.String,
  sharedCommits: Count,
  degree: UnitInterval,
  distance: Count,
  testPair: Schema.Boolean,
  kinds: Schema.Struct({ a: FileKind, b: FileKind }),
  crossesModule: Schema.Boolean,
  imports: ImportRelation,
});
export type Coupling = typeof Coupling.Type;

export const Report = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  tool: Schema.Struct({
    name: Schema.Literal("codeheat"),
    version: Schema.String,
  }),
  generatedAt: Schema.String,
  repository: Schema.Struct({
    name: Schema.String,
    head: Schema.NullOr(Schema.String),
    scope: Schema.String,
    shallow: Schema.Boolean,
  }),
  ...WindowFields,
  comparison: Schema.NullOr(Comparison),
  thresholds: Thresholds,
  totals: Schema.Struct({
    files: Count,
    contracts: Count,
    couplings: Count,
    modules: Count,
  }),
  files: Schema.Array(FileStats),
  contracts: Schema.Array(ContractFile),
  ubiquitousFiles: Schema.Array(UbiquitousFile),
  ...DesignFitFields,
  couplings: Schema.Array(Coupling),
  modules: Schema.Array(Module),
  copyFamilies: Schema.Array(CopyFamily),
  distantCouplings: Schema.Array(DistantCoupling),
  moduleCoupling: Schema.Array(ModuleCoupling),
  cliques: Schema.Array(Clique),
  cliquesPartial: Schema.Boolean,
  unstableInterfaces: Schema.Array(UnstableInterface),
  dependencyDirection: Schema.Array(DependencyDirection),
});
export type Report = typeof Report.Type;
