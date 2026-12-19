import { Schema } from "effect";

import { Count } from "./scalars.js";

export const LogicalChanges = Schema.Struct({
  by: Schema.Literals(["pr", "ticket", "mixed", "commit"]),
  count: Count,
  largest: Count,
});
