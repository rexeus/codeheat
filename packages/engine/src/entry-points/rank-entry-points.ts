import { Order } from "effect";

import type { EntryPoint } from "../report/entry-point.js";
import { roundReported } from "../report/precision.js";
import type { Entry } from "./candidate.js";
import { entriesOf } from "./entries-of.js";
import { foldsOf } from "./fold-boundaries-and-cliques.js";
import { gatherCandidates } from "./gather-candidates.js";
import type { EntryPointInput } from "./gather-candidates.js";
import type { EntryLimits } from "./limits.js";

const byScore = (a: Entry, b: Entry): number =>
  b.score - a.score ||
  Order.String(a.kind, b.kind) ||
  Order.String(
    [...a.territories, ...a.files].join("\n"),
    [...b.territories, ...b.files].join("\n"),
  );

const pick = (
  entries: ReadonlyArray<Entry>,
  limits: EntryLimits,
): ReadonlyArray<Entry> => {
  const perKind = new Map<string, Array<Entry>>();
  for (const entry of entries.toSorted(byScore)) {
    const own = perKind.get(entry.kind) ?? [];
    if (own.length < limits.maxEntriesPerKind) {
      own.push(entry);
      perKind.set(entry.kind, own);
    }
  }
  const best = [...perKind.values()].flatMap((own) => own.slice(0, 1));
  const rest = [...perKind.values()]
    .flatMap((own) => own.slice(1))
    .filter(({ score }) => score >= limits.minEntryScore);
  return [
    ...best,
    ...rest.toSorted(byScore).slice(0, limits.maxEntries - best.length),
  ]
    .slice(0, limits.maxEntries)
    .toSorted(byScore);
};

const namedBy = (entry: Entry): ReadonlyArray<string> =>
  entry.findings.flatMap(({ files }) => files);

const isAboutFiles = ({ kind }: Entry): boolean =>
  kind === "hub" || kind === "coupling" || kind === "copies";

const pickWithoutRepeats = (
  entries: ReadonlyArray<Entry>,
  limits: EntryLimits,
): ReadonlyArray<Entry> => {
  const picked = pick(entries, limits);
  const repeat = picked.find(
    (entry, index) =>
      isAboutFiles(entry) &&
      entry.files.length > 0 &&
      picked
        .slice(0, index)
        .some((higher) =>
          entry.files.every((file) => namedBy(higher).includes(file)),
        ),
  );
  return repeat === undefined
    ? picked
    : pickWithoutRepeats(
        entries.filter((entry) => entry !== repeat),
        limits,
      );
};

const scored = (entries: ReadonlyArray<Entry>): ReadonlyArray<Entry> =>
  entries
    .map((entry) =>
      Object.assign({}, entry, { score: roundReported(entry.score) }),
    )
    .filter(({ score }) => score > 0);

const settled = (
  entries: ReadonlyArray<Entry>,
  limits: EntryLimits,
): ReadonlyArray<Entry> => {
  const picked = pickWithoutRepeats(entries, limits);
  const { absorbed, merged } = foldsOf(picked);
  return absorbed.size === 0
    ? picked
    : settled(
        entries
          .filter((entry) => !absorbed.has(entry))
          .map((entry) => merged.get(entry) ?? entry),
        limits,
      );
};

export const rankEntryPoints = (
  input: EntryPointInput,
): ReadonlyArray<EntryPoint> =>
  settled(scored(entriesOf(gatherCandidates(input))), input.limits).map(
    (entry, index) => Object.assign({ rank: index + 1 }, entry),
  );
