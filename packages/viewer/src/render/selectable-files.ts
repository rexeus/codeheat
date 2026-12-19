import type { Report } from "@codeheat/engine";

import { listedHotspotPaths } from "../hotspots/overview-hotspots.js";
import type { PartnerIndex } from "../selection/partners.js";

export const selectableFiles = (
  { files }: Report,
  partnerIndex: PartnerIndex,
): Set<string> =>
  new Set([...partnerIndex.keys(), ...listedHotspotPaths(files)]);
