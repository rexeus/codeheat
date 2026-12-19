const MAX_SERIES_WINDOWS = 12;

export const SERIES_MIN_MONTHS = 24;

const QUARTER_MS = (365.25 / 4) * 24 * 60 * 60 * 1000;

export type SliceRange = { readonly since: string; readonly until: string };

export const sliceRanges = ({
  since,
  until,
}: SliceRange): ReadonlyArray<SliceRange> => {
  const start = Date.parse(since);
  const end = Date.parse(until);
  const count = Math.min(
    MAX_SERIES_WINDOWS,
    Math.round((end - start) / QUARTER_MS),
  );
  if (!(count >= 2)) {
    return [];
  }
  const length = (end - start) / count;
  const boundary = (index: number): string => {
    if (index === 0) {
      return since;
    }
    return index === count
      ? until
      : new Date(start + index * length).toISOString();
  };
  return Array.from({ length: count }, (_, index) => ({
    since: boundary(index),
    until: boundary(index + 1),
  }));
};

export const sliceStarts = (
  ranges: ReadonlyArray<SliceRange>,
): ReadonlyArray<number> =>
  ranges.slice(1).map(({ since }) => Math.floor(Date.parse(since) / 1000));
