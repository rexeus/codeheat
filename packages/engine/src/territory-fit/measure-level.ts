import { countedChanges } from "../coupling/coupling.js";
import { findCliques } from "../distant/cliques.js";
import { moduleCoChange } from "../distant/module-co-change.js";
import type { ModuleCoChange } from "../distant/module-co-change.js";
import { withModuleErosion } from "../erosion/module-erosion.js";
import { measureFixes } from "../fixes/fix-density.js";
import type { History } from "../history/history.js";
import type { Clique } from "../report/clique.js";
import { roundReported } from "../report/precision.js";
import type { Coupling } from "../report/report.js";
import type { TerritoryFit } from "../report/territory-fit.js";
import { measureRadius } from "../spread/change-radius.js";
import { crossingPairs } from "./crossing-pairs.js";
import type { AreaCrossings } from "./crossing-pairs.js";
import type { Level } from "./levels.js";
import { strongestPartners } from "./partners.js";
import { touchedAreas } from "./touched-areas.js";

export type LevelFit = Pick<
  TerritoryFit,
  | "detail"
  | "containment"
  | "radius"
  | "partner"
  | "distantPairs"
  | "hiddenPairs"
  | "cliques"
  | "erosion"
  | "fixDensity"
>;

type ChangeHistory = Pick<History, "changes" | "paths">;

export type LevelInput = {
  readonly couplings: ReadonlyArray<Coupling>;
  readonly history: ChangeHistory;
  readonly series: ReadonlyArray<{ readonly history: ChangeHistory }>;
  readonly minChanges: number;
};

type Tally = { commits: number; local: number };

const tally = (
  touched: ReadonlyArray<ReadonlySet<string>>,
): ReadonlyMap<string, Tally> => {
  const tallies = new Map<string, Tally>();
  for (const areas of touched) {
    for (const area of areas) {
      const own = tallies.get(area) ?? { commits: 0, local: 0 };
      own.commits += 1;
      own.local += areas.size === 1 ? 1 : 0;
      tallies.set(area, own);
    }
  }
  return tallies;
};

export type MeasuredLevel = {
  readonly fits: ReadonlyMap<string, LevelFit>;
  readonly cliques: ReadonlyArray<Clique>;
  readonly coChange: ModuleCoChange;
  readonly crossings: AreaCrossings;
};

type Area = {
  readonly path: string;
  readonly testOnly: boolean;
  readonly commits: number;
};

const areasOf = (
  level: Level,
  tallies: ReadonlyMap<string, Tally>,
): ReadonlyArray<Area> =>
  level.areas.map(({ id, kind }) => ({
    path: id,
    testOnly: kind === "tests",
    commits: kind === "other" ? 0 : (tallies.get(id)?.commits ?? 0),
  }));

const testOnlyIds = (areas: ReadonlyArray<Area>): ReadonlySet<string> =>
  new Set(areas.filter((area) => area.testOnly).map((area) => area.path));

const overTime = (
  level: Level,
  areas: ReadonlyArray<Area>,
  input: LevelInput,
  touched: ReadonlyArray<ReadonlySet<string>>,
) => {
  const testOnly = testOnlyIds(areas);
  const windows = input.series.map(({ history }) =>
    touchedAreas(history, level.areaOfFile, testOnly),
  );
  const fixes = measureFixes(
    countedChanges(input.history.changes),
    touched,
    areas,
  );
  return {
    erosions: new Map(
      withModuleErosion(areas, windows).map((area) => [
        area.path,
        area.erosion,
      ]),
    ),
    fixes: new Map(fixes.modules.map((area) => [area.path, area.fixDensity])),
  };
};

export const measureLevel = (
  level: Level,
  input: LevelInput,
): MeasuredLevel => {
  const testOnly = new Set(
    level.areas.filter(({ kind }) => kind === "tests").map(({ id }) => id),
  );
  const touched = touchedAreas(input.history, level.areaOfFile, testOnly);
  const tallies = tally(touched);
  const areas = areasOf(level, tallies);
  const radii = new Map(
    measureRadius(touched, areas).modules.map((area) => [area.path, area]),
  );
  const { erosions, fixes } = overTime(level, areas, input, touched);
  const coChange = moduleCoChange(touched, areas, input.minChanges);
  const { cliques } = findCliques(coChange, touched);
  const partners = strongestPartners(coChange);
  const crossings = crossingPairs(input.couplings, level.areaOfFile, testOnly);
  const fits = new Map(
    areas.map(({ path, testOnly: onlyTests }): [string, LevelFit] => {
      const own = tallies.get(path);
      return [
        path,
        {
          detail: level.detail,
          containment:
            own === undefined || onlyTests
              ? null
              : roundReported(own.local / own.commits),
          radius: radii.get(path)?.radius ?? null,
          partner: partners.get(path) ?? null,
          distantPairs: crossings.ofArea.get(path)?.pairs ?? 0,
          hiddenPairs: crossings.ofArea.get(path)?.hidden ?? 0,
          cliques: cliques.filter(({ modules }) => modules.includes(path))
            .length,
          erosion: erosions.get(path) ?? null,
          fixDensity: fixes.get(path) ?? null,
        },
      ];
    }),
  );
  return { fits, cliques, coChange, crossings };
};
