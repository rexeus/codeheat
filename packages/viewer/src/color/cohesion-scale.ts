export const COHESION_STEP_COUNT = 7;

const UPPER_BOUNDS = [0.25, 0.4, 0.55, 0.7, 0.85] as const;

export const cohesionStep = (cohesion: number | null): number => {
  if (cohesion === null) {
    return 0;
  }
  const band = UPPER_BOUNDS.findIndex((bound) => cohesion < bound);
  return band === -1 ? UPPER_BOUNDS.length + 1 : band + 1;
};
