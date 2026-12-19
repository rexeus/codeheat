import type { Report } from "@codeheat/engine";

import { quietWindowOf } from "./quiet-window.js";

export type VerdictLevel = Report["verdict"]["level"];

export type Verdict = {
  readonly level: VerdictLevel;
  readonly label: string;
  readonly reason: string;
  readonly note: string;
};

const LABELS: Record<VerdictLevel, string> = {
  holds: "Holds up",
  mixed: "Holds in parts",
  strained: "Under strain",
  unknown: "Not enough evidence",
};

const NO_TERRITORIES =
  "This report has no territories, so it cannot say whether the design holds; analyze again with a current codeheat.";

const NO_VERDICT =
  "This report has no verdict; analyze again with a current codeheat.";

const TOO_LITTLE_EVIDENCE =
  "Too little of the change effort sits in territories with enough changes to judge the design.";

type Words = Pick<Verdict, "reason" | "note">;

const TOO_LITTLE: Words = { reason: TOO_LITTLE_EVIDENCE, note: "" };

const WORDS: Record<
  NonNullable<Report["verdict"]["reason"]>,
  (report: Report) => Words
> = {
  "no-territories": (report) => ({
    reason: report.territories.nodes.length === 0 ? NO_TERRITORIES : NO_VERDICT,
    note: "",
  }),
  "quiet-window": (report) => {
    const quiet = quietWindowOf(report);
    return quiet === null
      ? TOO_LITTLE
      : { reason: quiet.sentence, note: quiet.note };
  },
  "too-little-evidence": () => TOO_LITTLE,
};

export const describeVerdict = (report: Report): Verdict => {
  const { level, reason } = report.verdict;
  return {
    level,
    label: LABELS[level],
    ...(reason === null ? { reason: "", note: "" } : WORDS[reason](report)),
  };
};
