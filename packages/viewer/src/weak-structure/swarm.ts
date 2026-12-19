export type Dot = { readonly x: number; readonly r: number };

export type PlacedDot = Dot & { readonly y: number };

const GAP = 1;
const STEP = 5;
const MAX_TRIES = 40;

const overlaps = (dot: Dot, y: number, placed: readonly PlacedDot[]): boolean =>
  placed.some(
    (other) => Math.hypot(other.x - dot.x, other.y - y) < other.r + dot.r + GAP,
  );

const offset = (attempt: number): number =>
  (attempt % 2 === 1 ? -1 : 1) * Math.ceil(attempt / 2) * STEP;

export const swarmOf = (dots: readonly Dot[]): PlacedDot[] => {
  const placed: PlacedDot[] = [];
  for (const dot of dots) {
    let attempt = 0;
    while (attempt < MAX_TRIES && overlaps(dot, offset(attempt), placed)) {
      attempt += 1;
    }
    placed.push({ ...dot, y: offset(attempt) });
  }
  return placed;
};
