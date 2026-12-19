import { countedChanges } from "../coupling/coupling.js";
import { findCliques } from "../distant/cliques.js";
import {
  moduleCoChange,
  moduleCouplings,
} from "../distant/module-co-change.js";
import { withModuleErosion } from "../erosion/module-erosion.js";
import { judgeErosion } from "../erosion/repository-erosion.js";
import { measureFixes } from "../fixes/fix-density.js";
import { withHeat } from "../heat/with-heat.js";
import { touchedModules } from "../modules/touched-modules.js";
import type { Coupling } from "../report/report.js";
import { measureSpread } from "../spread/measure-spread.js";
import { measureSlices } from "./measure-series.js";
import type { Universe, measureWindows } from "./measure.js";
import type { WindowHistories } from "./windows.js";

export const measureDesignFit = (
  universe: Universe,
  histories: WindowHistories,
  measured: ReturnType<typeof measureWindows>,
  couplings: ReadonlyArray<Coupling>,
) => {
  const touched = touchedModules(histories.current, universe);
  const coChange = moduleCoChange(
    touched,
    measured.modules,
    measured.thresholds.minModuleCommits,
  );
  const cliqueSearch = findCliques(coChange, touched);
  const spread = measureSpread(histories.current, touched, measured, couplings);
  const slices = measureSlices(universe, histories.series, {
    ...measured,
    modules: spread.modules,
  });
  const series = slices.map(({ window }) => window);
  const fixes = measureFixes(
    countedChanges(histories.current.changes),
    touched,
    withModuleErosion(
      spread.modules,
      slices.map((slice) => slice.touched),
    ),
  );
  return {
    ...spread,
    ...fixes,
    files: withHeat(
      measured.files,
      slices.map((slice) => slice.heat),
    ),
    series,
    seriesSince: series[0]?.since ?? null,
    erosion: judgeErosion(series),
    moduleCoupling: moduleCouplings(coChange),
    cliques: cliqueSearch.cliques,
    cliquesPartial: cliqueSearch.partial,
  };
};
