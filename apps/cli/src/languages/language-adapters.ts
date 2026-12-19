import { typescriptAdapter } from "@codeheat/engine";
import type { LanguageAdapter } from "@codeheat/engine";
import { Context, Effect, Schema } from "effect";

export class ParserUnavailable extends Schema.TaggedError<ParserUnavailable>()(
  "ParserUnavailable",
  { reason: Schema.String },
) {}

const firstLine = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error)).split("\n")[0] ?? "";

const loadOxcAdapters = Effect.tryPromise({
  try: () => import("oxc-parser"),
  catch: (error) => new ParserUnavailable({ reason: firstLine(error) }),
}).pipe(Effect.map(({ parseSync }) => [typescriptAdapter(parseSync)]));

export const LanguageAdapters = Context.Reference<
  Effect.Effect<ReadonlyArray<LanguageAdapter>, ParserUnavailable>
>("codeheat/LanguageAdapters", { defaultValue: () => loadOxcAdapters });
