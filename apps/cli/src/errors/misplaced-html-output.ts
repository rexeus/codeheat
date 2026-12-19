import { Schema } from "effect";

export class MisplacedHtmlOutput extends Schema.TaggedError<MisplacedHtmlOutput>()(
  "MisplacedHtmlOutput",
  { path: Schema.String },
) {}
