import type { Report } from "@codeheat/engine";
import { Console, Effect } from "effect";

export const warnIfEntryMatchedNothing = (
  report: Report,
  entry: ReadonlyArray<string>,
): Effect.Effect<void> =>
  entry.length > 0 && report.modules.every((m) => m.entryPoints.length === 0)
    ? Console.error(
        "codeheat: --entry matched no file of the analysis universe",
      )
    : Effect.void;
