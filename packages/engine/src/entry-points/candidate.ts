import type { EntryPoint } from "../report/entry-point.js";
import { roundReported } from "../report/precision.js";

export type Finding = EntryPoint["findings"][number];

export type Candidate = Omit<EntryPoint, "rank" | "findings"> & {
  readonly parts?: ReadonlyArray<Finding>;
};

export type Entry = Omit<EntryPoint, "rank">;

export const findingOf = ({
  kind,
  verdict,
  designMove,
  evidence,
  files,
  territories,
}: Candidate): Finding => ({
  kind,
  verdict,
  designMove,
  evidence,
  files,
  territories,
});

export const evidenceOf = (
  numbers: Readonly<Record<string, number | null | undefined>>,
): Readonly<Record<string, number>> =>
  Object.fromEntries(
    Object.entries(numbers).flatMap(([name, value]) =>
      value === null || value === undefined
        ? []
        : [[name, roundReported(value)]],
    ),
  );
