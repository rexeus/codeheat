import { Effect, Option } from "effect";

import { MisplacedHtmlOutput } from "../errors/misplaced-html-output.js";

const HTML_FILE = /\.html$/iu;

export const rejectMisplacedHtmlOutput = (options: {
  readonly path: Option.Option<string>;
  readonly html: boolean;
  readonly out: Option.Option<string>;
}): Effect.Effect<void, MisplacedHtmlOutput> =>
  Option.isSome(options.path) &&
  options.html &&
  Option.isNone(options.out) &&
  HTML_FILE.test(options.path.value)
    ? Effect.fail(new MisplacedHtmlOutput({ path: options.path.value }))
    : Effect.void;
