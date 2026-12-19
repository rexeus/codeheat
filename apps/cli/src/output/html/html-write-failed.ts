import { Schema } from "effect";

export class HtmlWriteFailed extends Schema.TaggedError<HtmlWriteFailed>()(
  "HtmlWriteFailed",
  { path: Schema.String, reason: Schema.String },
) {}
