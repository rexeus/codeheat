export const HEAT_STEP_COUNT = 9;

const BANDS = [0.02, 0.05, 0.1, 0.2, 0.35, 0.5, 0.7] as const;

export type HeatScale = (score: number) => number;

const countGreater = (descending: readonly number[], score: number): number => {
  let [low, high] = [0, descending.length];
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((descending[middle] ?? 0) > score) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
};

export const makeHeatScale = (scores: readonly number[]): HeatScale => {
  const scored = scores.filter((score) => score > 0).toSorted((a, b) => b - a);
  return (score) => {
    if (score <= 0 || scored.length === 0) {
      return 0;
    }
    const share = countGreater(scored, score) / scored.length;
    const band = BANDS.findIndex((limit) => share < limit);
    return band === -1 ? 1 : HEAT_STEP_COUNT - 1 - band;
  };
};
