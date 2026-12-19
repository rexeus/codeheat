import type { Module, Report } from "@codeheat/engine";

import { percent } from "./format.js";

const MIN_CHANGES_FOR_P90 = 10;

const moduleCount = (count: number): string =>
  `${count} ${count === 1 ? "module" : "modules"}`;

export const spreadLines = ({
  changeRadius,
}: Pick<Report, "changeRadius">): ReadonlyArray<string> => {
  if (changeRadius === null) {
    return [];
  }
  const { changes, median, p90, local } = changeRadius;
  const clauses = [
    `a typical change touches ${moduleCount(median)}`,
    ...(changes >= MIN_CHANGES_FOR_P90
      ? [`9 in 10 touch at most ${moduleCount(p90)}`]
      : []),
    `${percent(local)} stay in one module`,
  ];
  return [
    `Across ${changes} ${changes === 1 ? "change" : "changes"}, ${clauses.join("; ")}.`,
  ];
};

export const radiusClause = ({ radius }: Pick<Module, "radius">): string =>
  radius === null
    ? ""
    : `; a typical change touching it touches ${moduleCount(radius)}`;
