import type { LanguageAdapter } from "@codeheat/engine";
import { Console, Effect } from "effect";

import { escapeForTerminal } from "../output/escape.js";
import { LanguageAdapters } from "./language-adapters.js";
import type { ParserUnavailable } from "./language-adapters.js";

const noteUnavailable = ({ reason }: ParserUnavailable): Effect.Effect<[]> =>
  Console.error(
    `codeheat: the code parser is unavailable (${escapeForTerminal(reason)}); import relations and module depth are not reported`,
  ).pipe(Effect.as([]));

export const loadLanguageAdapters: Effect.Effect<
  ReadonlyArray<LanguageAdapter>
> = Effect.gen(function* () {
  const load = yield* LanguageAdapters;
  return yield* Effect.catchTag(load, "ParserUnavailable", noteUnavailable);
});
