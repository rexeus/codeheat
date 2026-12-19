import type { Report } from "@codeheat/engine";

import { escapeForTerminal } from "../escape.js";
import { contractNote } from "./contract-view.js";
import { day } from "./format.js";
import { lastChangeLines } from "./last-change-view.js";
import { spreadLines } from "./spread-view.js";
import type { Style } from "./style.js";

export const summaryLines = (
  report: Report,
  style: Style,
): ReadonlyArray<string> => [
  style.bold(
    `${escapeForTerminal(report.repository.name)}  ${day(report.window.since)} to ${day(report.window.until)}  ${report.window.commits} commits, ${report.totals.files} files${contractNote(report)}`,
  ),
  ...lastChangeLines(report),
  ...spreadLines(report),
];
