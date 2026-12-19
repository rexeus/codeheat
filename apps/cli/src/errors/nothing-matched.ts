import { Schema } from "effect";

export class NothingMatched extends Schema.TaggedError<NothingMatched>()(
  "NothingMatched",
  {
    patterns: Schema.Array(Schema.String),
    contracts: Schema.Array(Schema.String),
  },
) {}

export const contractFileMessage = (path: string): string =>
  `"${path}" is a contract file; inspect the code that changes with it`;
