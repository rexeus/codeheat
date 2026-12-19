import type { PathMatcher } from "./filter.js";
import type { Partner, PartnerIndex } from "./partners.js";

export type Selection = {
  readonly path: string;
  readonly partners: ReadonlyMap<string, Partner>;
};

export const selectionOf = (path: string, index: PartnerIndex): Selection => ({
  path,
  partners: new Map(
    (index.get(path) ?? []).map((partner) => [partner.path, partner]),
  ),
});

export type Highlight = "selected" | "partner" | "match" | "dimmed" | "none";

export const highlightOf = (
  paths: readonly string[],
  selection: Selection | null,
  matcher: PathMatcher | null,
): Highlight => {
  if (selection !== null) {
    if (paths.includes(selection.path)) {
      return "selected";
    }
    return paths.some((path) => selection.partners.has(path))
      ? "partner"
      : "dimmed";
  }
  if (matcher === null) {
    return "none";
  }
  return paths.some((path) => matcher(path)) ? "match" : "dimmed";
};
