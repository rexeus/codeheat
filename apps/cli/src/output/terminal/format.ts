export const percent = (fraction: number): string =>
  `${Math.round(fraction * 100)}%`;

export const day = (timestamp: string): string => timestamp.slice(0, 10);

export const twoDecimals = (value: number): string =>
  String(Number(value.toFixed(2)));

export const month = (timestamp: string): string => timestamp.slice(0, 7);
