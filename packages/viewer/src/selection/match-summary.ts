import type { FileStats } from "@codeheat/engine";

import { formatCount } from "../render/format.js";
import type { PathMatcher } from "./filter.js";

export type FilterScope = {
  readonly files: readonly FileStats[];
  readonly territory: string | null;
};

export const matchSummary = (
  matcher: PathMatcher | null,
  { files, territory }: FilterScope,
): string => {
  if (matcher === null) {
    return "";
  }
  const matching = files.filter(({ path }) => matcher(path)).length;
  const where = territory === null ? "" : ` in ${territory}`;
  return `${formatCount(matching)} of ${formatCount(files.length)} files${where} match`;
};
