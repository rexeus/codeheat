import type { SubjectKind } from "./subject-kind.js";

export type LogicalChange = {
  readonly subjectKind: SubjectKind;
  readonly files: Uint32Array;
  readonly size: number;
};
