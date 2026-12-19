import type { Coupling, Report } from "@codeheat/engine";

import { escapeForTerminal } from "../escape.js";
import { percent } from "./format.js";

const SHOWN_UBIQUITOUS = 3;

export const contractNote = (report: Report): string => {
  const { contracts } = report.totals;
  return contracts === 0
    ? ""
    : `, ${contracts} contract ${contracts === 1 ? "file" : "files"}`;
};

export const isContractPair = ({ kinds }: Coupling): boolean =>
  kinds.a === "contract" && kinds.b === "contract";

export const coupledPath = (
  path: string,
  kind: Coupling["kinds"]["a"],
): string =>
  escapeForTerminal(path) + (kind === "contract" ? " (contract)" : "");

export const partnerName = (partner: {
  readonly path: string;
  readonly contractsOnly: boolean;
}): string =>
  escapeForTerminal(partner.path) +
  (partner.contractsOnly ? " (contracts)" : "");

export const ubiquitousLines = (report: Report): ReadonlyArray<string> => {
  const { ubiquitousFiles, thresholds } = report;
  if (ubiquitousFiles.length === 0) {
    return [];
  }
  const shown = ubiquitousFiles
    .slice(0, SHOWN_UBIQUITOUS)
    .map((file) => `${escapeForTerminal(file.path)} (${percent(file.share)})`);
  const hidden = ubiquitousFiles.length - shown.length;
  return [
    `Left out for changing in over ${percent(thresholds.ubiquitousShare)} of changes: ${shown.join(", ")}${hidden > 0 ? ` +${hidden} more` : ""}`,
  ];
};
