import { Schema } from "effect";

export class PathNotFound extends Schema.TaggedError<PathNotFound>()(
  "PathNotFound",
  { path: Schema.String },
) {}
