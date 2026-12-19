import type { Entry } from "./candidate.js";

const isWithin = (boundary: Entry, clique: Entry): boolean =>
  boundary.territories.every((id) => clique.territories.includes(id));

const MAX_CLIQUE_FOR_PAIR = 3;

const isSmallEnough = (boundary: Entry, clique: Entry): boolean =>
  boundary.territories.length === 2 &&
  clique.territories.length <= MAX_CLIQUE_FOR_PAIR;

const outranks = (higher: Entry, lower: Entry): boolean =>
  higher.score > lower.score ||
  (higher.score === lower.score &&
    higher.kind === "boundary" &&
    lower.kind === "clique");

const explainedBy = (
  entry: Entry,
  others: ReadonlyArray<Entry>,
): ReadonlyArray<Entry> =>
  others.filter(
    (other) =>
      other.kind !== entry.kind &&
      outranks(entry, other) &&
      (entry.kind === "boundary"
        ? isWithin(entry, other) && isSmallEnough(entry, other)
        : isWithin(other, entry)),
  );

type Folds = {
  readonly absorbed: ReadonlySet<Entry>;
  readonly merged: ReadonlyMap<Entry, Entry>;
};

export const foldsOf = (entries: ReadonlyArray<Entry>): Folds => {
  const taking = new Map<Entry, ReadonlyArray<Entry>>();
  const absorbed = new Set<Entry>();
  const explainers = entries
    .filter(({ kind }) => kind === "boundary" || kind === "clique")
    .toSorted((a, b) => b.score - a.score);
  for (const entry of explainers) {
    if (absorbed.has(entry)) {
      continue;
    }
    const taken = explainedBy(
      entry,
      explainers.filter((other) => !absorbed.has(other)),
    );
    if (taken.length > 0) {
      taking.set(entry, taken);
    }
    for (const other of taken) {
      absorbed.add(other);
    }
  }
  const merged = new Map(
    [...taking].map(([entry, taken]) => [
      entry,
      Object.assign({}, entry, {
        findings: [
          ...entry.findings,
          ...taken.flatMap(({ findings }) => findings),
        ],
      }),
    ]),
  );
  return { absorbed, merged };
};
