const STEPS = 3;

export const containmentStep = (
  containment: number | null,
  limit: number,
): string => {
  if (containment === null) {
    return "none";
  }
  if (containment <= limit) {
    const step = Math.floor((containment / Math.max(limit, 1e-9)) * STEPS);
    return `leak-${Math.min(STEPS, step + 1)}`;
  }
  const step = Math.ceil(((containment - limit) / (1 - limit)) * STEPS);
  return `hold-${Math.max(1, Math.min(STEPS, step))}`;
};
