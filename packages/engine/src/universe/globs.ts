import picomatch from "picomatch";

const withoutLeadingDotSlash = (pattern: string): string =>
  pattern.startsWith("./") ? pattern.slice(2) : pattern;

export const matchesAny = (
  patterns: ReadonlyArray<string>,
): ((path: string) => boolean) => {
  const normalized = patterns.map((pattern) => withoutLeadingDotSlash(pattern));
  if (normalized.length === 0) {
    return () => false;
  }
  const exact = new Set(normalized);
  const glob = picomatch(normalized, { dot: true });
  return (path) => exact.has(path) || glob(path);
};

export const isGlob = (pattern: string): boolean =>
  picomatch.scan(pattern).isGlob;
