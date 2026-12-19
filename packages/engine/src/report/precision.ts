const FACTOR = 10 ** 4;

export const roundReported = (value: number): number =>
  Math.round(value * FACTOR) / FACTOR;
