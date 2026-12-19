export type ColorMode = "heat" | "cohesion" | "change";

export const parseColorMode = (value: string | null): ColorMode | null =>
  value === "heat" || value === "cohesion" || value === "change" ? value : null;

export const modeFromHash = (
  hash: string,
  hasComparison: boolean,
): ColorMode => {
  const requested = parseColorMode(
    new URLSearchParams(hash.replace(/^#/u, "")).get("mode"),
  );
  return requested === "change" && !hasComparison
    ? "heat"
    : (requested ?? "heat");
};

export const hashOfMode = (mode: ColorMode): string =>
  mode === "heat" ? "" : `#mode=${mode}`;
