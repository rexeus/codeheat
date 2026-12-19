import { Schema } from "effect";

import { Count, UnitInterval } from "./scalars.js";

export const FileKind = Schema.Literals(["code", "contract"]);
export type FileKind = typeof FileKind.Type;

export const ContractFile = Schema.Struct({
  path: Schema.String,
  module: Schema.String,
  revisions: Count,
  changes: Count,
  linesAdded: Count,
  linesDeleted: Count,
});
export type ContractFile = typeof ContractFile.Type;

export const UbiquitousFile = Schema.Struct({
  path: Schema.String,
  commits: Count,
  share: UnitInterval,
});
export type UbiquitousFile = typeof UbiquitousFile.Type;
