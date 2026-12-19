import { Schema } from "effect";

export const ImportRelation = Schema.NullOr(
  Schema.Literals(["a→b", "b→a", "both", "none"]),
);
