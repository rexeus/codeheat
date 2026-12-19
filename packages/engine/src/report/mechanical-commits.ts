import { Schema } from "effect";

import { Count } from "./scalars.js";

export const MechanicalCommits = Schema.Struct({
  ignored: Count,
  renames: Count,
  whitespace: Count,
  reverts: Count,
  duplicates: Count,
});
