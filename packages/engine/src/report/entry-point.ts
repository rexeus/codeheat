import { Schema } from "effect";

const EntryPointKind = Schema.Literals([
  "boundary",
  "hotspot",
  "clique",
  "copies",
  "hub",
  "coupling",
]);

const Finding = Schema.Struct({
  kind: EntryPointKind,
  verdict: Schema.String,
  designMove: Schema.String,
  evidence: Schema.Record(Schema.String, Schema.Finite),
  files: Schema.Array(Schema.String),
  territories: Schema.Array(Schema.String),
});

export const EntryPoint = Schema.Struct({
  rank: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  kind: EntryPointKind,
  score: Schema.Finite.check(Schema.isGreaterThan(0)),
  territories: Schema.Array(Schema.String),
  files: Schema.Array(Schema.String),
  evidence: Schema.Record(Schema.String, Schema.Finite),
  verdict: Schema.String,
  designMove: Schema.String,
  findings: Schema.Array(Finding),
});
export type EntryPoint = typeof EntryPoint.Type;
