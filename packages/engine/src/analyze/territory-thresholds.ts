import { ENTRY_THRESHOLDS } from "../entry-points/limits.js";
import { MAX_COUPLED_TERRITORIES } from "../territory-coupling/territory-pairs.js";
import {
  MIN_MIXED_LEAK_SHARE,
  MIN_STRAINED_LEAK_SHARE,
  MIN_VERDICT_COVERAGE,
} from "../verdict/judge-verdict.js";

export const TERRITORY_THRESHOLDS = {
  ...ENTRY_THRESHOLDS,
  maxCoupledTerritories: MAX_COUPLED_TERRITORIES,
  minVerdictCoverage: MIN_VERDICT_COVERAGE,
  minMixedLeakShare: MIN_MIXED_LEAK_SHARE,
  minStrainedLeakShare: MIN_STRAINED_LEAK_SHARE,
};
