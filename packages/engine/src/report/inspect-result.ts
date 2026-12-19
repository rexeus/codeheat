import { Schema } from "effect";

import { AnalysisWindow } from "./analysis-window.js";
import { FileKind } from "./contract-file.js";
import { CopyFamily } from "./copy-family.js";
import { EntryPoint } from "./entry-point.js";
import { Module } from "./module.js";
import { FileStats } from "./report.js";
import { Count, UnitInterval } from "./scalars.js";
import { Territory } from "./territory.js";

const Partner = Schema.Struct({
  path: Schema.String,
  sharedCommits: Count,
  probability: UnitInterval,
  kind: FileKind,
  testPair: Schema.Boolean,
  crossesModule: Schema.Boolean,
  distant: Schema.Boolean,
  imports: Schema.NullOr(
    Schema.Literals(["file→partner", "partner→file", "both", "none"]),
  ),
});

const InspectEntry = Schema.Struct({
  ...FileStats.fields,
  of: Count,
  partners: Schema.Array(Partner),
  copyFamily: Schema.NullOr(CopyFamily),
  entryPoints: Schema.Array(EntryPoint),
});

export const InspectResult = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  window: AnalysisWindow,
  matches: Schema.Array(InspectEntry),
  modules: Schema.Array(Module),
  territories: Schema.Array(Territory),
  contractFiles: Schema.Array(Schema.String),
  unmatched: Schema.Array(Schema.String),
});
export type InspectResult = typeof InspectResult.Type;
