import { roundReported } from "../report/precision.js";
import { findingOf } from "./candidate.js";
import type { Candidate, Entry } from "./candidate.js";

const findingsOf = (candidate: Candidate): Entry["findings"] => [
  findingOf(candidate),
  ...(candidate.parts ?? []),
];

const single = (candidate: Candidate): Entry => ({
  kind: candidate.kind,
  score: candidate.score,
  territories: candidate.territories,
  files: candidate.files,
  evidence: candidate.evidence,
  verdict: candidate.verdict,
  designMove: candidate.designMove,
  findings: findingsOf(candidate),
});

const HOTSPOT_SUMS = ["chronicHeatShare", "chronicFiles"] as const;

const betweenEvidence = (
  boundary: Candidate,
  hotspots: ReadonlyArray<Candidate>,
): Entry["evidence"] => {
  const sums = HOTSPOT_SUMS.flatMap((key): Array<[string, number]> => {
    const values = hotspots.flatMap(({ evidence }) => evidence[key] ?? []);
    return values.length === 0
      ? []
      : [[key, roundReported(values.reduce((sum, value) => sum + value, 0))]];
  });
  return { ...Object.fromEntries(sums), ...boundary.evidence };
};

const together = (
  boundary: Candidate,
  hotspots: ReadonlyArray<Candidate>,
): Entry => {
  const [primary = boundary, ...others] = [boundary, ...hotspots].toSorted(
    (a, b) => b.score - a.score,
  );
  return {
    kind: primary.kind,
    score: primary.score,
    territories: [
      ...new Set(
        [primary, ...others].flatMap(({ territories }) => territories),
      ),
    ],
    files: [],
    evidence:
      boundary.territories.length > 1
        ? betweenEvidence(boundary, hotspots)
        : Object.fromEntries(
            [...others.toReversed(), primary].flatMap(({ evidence }) =>
              Object.entries(evidence),
            ),
          ),
    verdict: primary.verdict,
    designMove: primary.designMove,
    findings: [primary, ...others].flatMap((each) => findingsOf(each)),
  };
};

export const entriesOf = (
  candidates: ReadonlyArray<Candidate>,
): ReadonlyArray<Entry> => {
  const boundaries = candidates.filter(({ kind }) => kind === "boundary");
  const hotspotsOf = (boundary: Candidate): ReadonlyArray<Candidate> =>
    candidates.filter(
      ({ kind, territories }) =>
        kind === "hotspot" &&
        territories.some((id) => boundary.territories.includes(id)),
    );
  const joined = new Set(boundaries.flatMap((each) => hotspotsOf(each)));
  return [
    ...boundaries.map((boundary) => together(boundary, hotspotsOf(boundary))),
    ...candidates
      .filter(({ kind }) => kind !== "boundary")
      .filter((candidate) => !joined.has(candidate))
      .map((candidate) => single(candidate)),
  ];
};
