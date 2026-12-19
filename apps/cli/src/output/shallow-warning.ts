import type { Report } from "@codeheat/engine";
import { Console, Effect } from "effect";

export const warnIfShallow = (report: Report): Effect.Effect<void> =>
  Effect.gen(function* () {
    if (!report.repository.shallow) {
      return;
    }
    yield* Console.error(
      "codeheat: shallow clone: history before its oldest fetched commit is missing; run git fetch --unshallow for full results",
    );
    if (report.comparison?.previousTruncated === true) {
      yield* Console.error(
        "codeheat: shallow clone: the previous window reaches past the oldest fetched commit, so the comparison is incomplete",
      );
    }
  });
