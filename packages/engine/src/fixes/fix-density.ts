import type { LogicalChange } from "../changes/logical-change.js";
import type { FixDensity } from "../report/fix-density.js";
import type { Module } from "../report/module.js";
import { roundReported } from "../report/precision.js";

export const MIN_CONVENTION_SHARE = 0.05;

type Tally = { changes: number; fixes: number; spanning: number };

const countChange = (
  tallies: Map<string, Tally>,
  touched: ReadonlySet<string>,
  fix: boolean,
  testOnly: ReadonlySet<string>,
): void => {
  const spans = [...touched].filter((path) => !testOnly.has(path)).length > 1;
  for (const path of touched) {
    const tally = tallies.get(path) ?? { changes: 0, fixes: 0, spanning: 0 };
    tally.changes += 1;
    tally.fixes += fix ? 1 : 0;
    tally.spanning += fix && spans && !testOnly.has(path) ? 1 : 0;
    tallies.set(path, tally);
  }
};

export const measureFixes = <Area extends Pick<Module, "path" | "testOnly">>(
  changes: ReadonlyArray<LogicalChange>,
  touched: ReadonlyArray<ReadonlySet<string>>,
  modules: ReadonlyArray<Area>,
): {
  readonly fixDensity: FixDensity;
  readonly modules: ReadonlyArray<Area & Pick<Module, "fixDensity">>;
} => {
  const fixes = changes.filter(({ subjectKind }) => subjectKind === "fix");
  const conventional = changes.filter(
    ({ subjectKind }) => subjectKind !== "other",
  );
  const known =
    changes.length > 0 &&
    conventional.length / changes.length >= MIN_CONVENTION_SHARE;
  const testOnly = new Set(
    modules.filter((module) => module.testOnly).map(({ path }) => path),
  );
  const tallies = new Map<string, Tally>();
  if (known) {
    for (const [index, change] of changes.entries()) {
      countChange(
        tallies,
        touched[index] ?? new Set(),
        change.subjectKind === "fix",
        testOnly,
      );
    }
  }
  return {
    fixDensity: {
      changes: changes.length,
      fixes: fixes.length,
      conventional:
        changes.length === 0
          ? 0
          : roundReported(conventional.length / changes.length),
      known,
      share: known ? roundReported(fixes.length / changes.length) : null,
    },
    modules: modules.map((module) => {
      const tally = tallies.get(module.path);
      return {
        ...module,
        fixDensity:
          tally === undefined || module.testOnly
            ? null
            : {
                fixes: tally.fixes,
                share: roundReported(tally.fixes / tally.changes),
                spanning: tally.spanning,
              },
      };
    }),
  };
};
