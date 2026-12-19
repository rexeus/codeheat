import { Schema } from "effect";

import { Count } from "./scalars.js";

export const Heat = Schema.Struct({
  kind: Schema.Literals(["chronic", "acute"]),
  hotWindows: Count,
  windows: Count,
});
export type Heat = typeof Heat.Type;
