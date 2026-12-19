type Focusable = { readonly isConnected: boolean };

export const zoomOrigin = <T extends Focusable>(
  active: T | null,
  body: T,
): T | null => (active === null || active === body ? null : active);

export const returnFocusTo = <T extends Focusable>(
  origin: T | null,
  fallback: T,
): T => (origin?.isConnected === true ? origin : fallback);
