import { Schema } from "effect";

export class FlagsConflict extends Schema.TaggedError<FlagsConflict>()(
  "FlagsConflict",
  { flags: Schema.Array(Schema.String) },
) {}
