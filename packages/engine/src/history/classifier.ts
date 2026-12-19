import { Effect } from "effect";

import { readMerges } from "../changes/merges.js";
import { classify } from "../mechanical/classify.js";
import type { Evidence } from "../mechanical/classify.js";
import { evidenceWithin } from "../mechanical/evidence.js";
import type { Entry } from "./scan.js";

export const classifierFor = (
  evidence: Evidence,
  span: ReadonlyArray<Entry>,
  since: string,
) =>
  Effect.gen(function* () {
    const narrowed = yield* evidenceWithin(
      evidence,
      span.map(({ signals }) => signals),
    );
    const merges = yield* readMerges({ since });
    return {
      merges,
      kindsOf: (window: ReadonlyArray<Entry>) =>
        classify(
          window.map(({ signals }) => signals),
          narrowed,
        ),
    };
  });
